import {
  BadRequestException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as QRCode from 'qrcode';

import type { LoginSesionExitosaDto } from '../dto/loginResponse.dto';
import {
  TOKEN_GENERATOR,
  type TokenGeneratorPort,
} from '../ports/output/tokenGenerator.port';
import {
  USUARIO_REPOSITORY,
  type UsuarioRepositoryPort,
} from '../ports/output/usuarioRepository.port';
import {
  cifrarSecretoMfa,
  construirOtpAuthUrl,
  descifrarSecretoMfa,
  generarSecretoBase32,
  verificarCodigoTotp,
} from '../../infrastructure/security/mfa/totp.util';

@Injectable()
export class MfaService {
  constructor(
    @Inject(USUARIO_REPOSITORY)
    private readonly usuarioRepository: UsuarioRepositoryPort,
    @Inject(TOKEN_GENERATOR)
    private readonly tokenGenerator: TokenGeneratorPort,
    private readonly configService: ConfigService,
  ) {}

  private obtenerClaveCifrado(): string {
    const clavePropia = (
      this.configService.get<string>('MFA_ENCRYPTION_KEY') ?? ''
    ).trim();
    if (clavePropia.length > 0) {
      return clavePropia;
    }
    return this.configService.getOrThrow<string>('JWT_SECRET');
  }

  private obtenerEmisor(): string {
    return (
      this.configService.get<string>('MFA_ISSUER') ||
      'Dashboard Empresarial Sulotec'
    );
  }

  async configurar(usuarioId: number): Promise<{
    otpauthUrl: string;
    qrDataUrl: string;
    secretoManual: string;
  }> {
    const usuario = await this.usuarioRepository.buscarPorIdConMfa(usuarioId);
    if (!usuario || usuario.estado !== 'ACTIVO') {
      throw new UnauthorizedException('Usuario no válido');
    }

    const secretoBase32 = generarSecretoBase32();
    const secretoCifrado = cifrarSecretoMfa(
      secretoBase32,
      this.obtenerClaveCifrado(),
    );
    await this.usuarioRepository.guardarSecretoMfa(usuario.id, secretoCifrado);

    const otpauthUrl = construirOtpAuthUrl(
      this.obtenerEmisor(),
      usuario.username,
      secretoBase32,
    );
    const qrDataUrl = await QRCode.toDataURL(otpauthUrl, {
      width: 220,
      margin: 1,
    });

    return {
      otpauthUrl,
      qrDataUrl,
      secretoManual: secretoBase32,
    };
  }

  async activar(
    usuarioId: number,
    codigo: string,
  ): Promise<{ mensaje: string; mfaHabilitado: boolean }> {
    const usuario = await this.usuarioRepository.buscarPorIdConMfa(usuarioId);
    if (!usuario || usuario.estado !== 'ACTIVO') {
      throw new UnauthorizedException('Usuario no válido');
    }
    if (!usuario.mfaSecretoCifrado) {
      throw new BadRequestException(
        'Primero debes iniciar la configuración de MFA para generar el código QR',
      );
    }

    const secreto = descifrarSecretoMfa(
      usuario.mfaSecretoCifrado,
      this.obtenerClaveCifrado(),
    );
    if (!verificarCodigoTotp(secreto, codigo)) {
      throw new BadRequestException('Código MFA inválido o expirado');
    }

    await this.usuarioRepository.activarMfa(usuario.id);
    return {
      mensaje: 'Verificación en dos pasos (MFA) activada correctamente',
      mfaHabilitado: true,
    };
  }

  async desactivar(
    usuarioId: number,
    codigo: string,
  ): Promise<{ mensaje: string; mfaHabilitado: boolean }> {
    const usuario = await this.usuarioRepository.buscarPorIdConMfa(usuarioId);
    if (!usuario || usuario.estado !== 'ACTIVO') {
      throw new UnauthorizedException('Usuario no válido');
    }
    if (usuario.mfaObligatorio) {
      throw new BadRequestException(
        'El MFA es obligatorio para esta cuenta y solo puede ser modificado por el Administrador',
      );
    }
    if (!usuario.mfaHabilitado || !usuario.mfaSecretoCifrado) {
      throw new BadRequestException('El MFA no está habilitado en esta cuenta');
    }

    const secreto = descifrarSecretoMfa(
      usuario.mfaSecretoCifrado,
      this.obtenerClaveCifrado(),
    );
    if (!verificarCodigoTotp(secreto, codigo)) {
      throw new BadRequestException('Código MFA inválido o expirado');
    }

    await this.usuarioRepository.desactivarMfa(usuario.id);
    return {
      mensaje: 'Verificación en dos pasos (MFA) desactivada correctamente',
      mfaHabilitado: false,
    };
  }

  async verificarLogin(
    mfaToken: string,
    codigo: string,
  ): Promise<LoginSesionExitosaDto> {
    const payload = await this.tokenGenerator.verificarTokenMfa(mfaToken);
    if (!payload) {
      throw new UnauthorizedException('Token MFA inválido o expirado');
    }

    const usuario = await this.usuarioRepository.buscarPorIdConMfa(payload.sub);
    if (
      !usuario ||
      usuario.estado !== 'ACTIVO' ||
      !usuario.mfaSecretoCifrado ||
      (!usuario.mfaHabilitado && !usuario.mfaObligatorio)
    ) {
      throw new UnauthorizedException('Sesión MFA no válida');
    }

    if ((usuario.tokenVersion ?? 0) !== payload.tokenVersion) {
      throw new UnauthorizedException('Sesión MFA revocada');
    }

    const secreto = descifrarSecretoMfa(
      usuario.mfaSecretoCifrado,
      this.obtenerClaveCifrado(),
    );
    if (!verificarCodigoTotp(secreto, codigo)) {
      throw new UnauthorizedException('Código de verificación MFA incorrecto');
    }

    // Primer inicio de sesión con MFA obligatorio: activa MFA definitivamente al confirmar el primer código
    if (!usuario.mfaHabilitado) {
      await this.usuarioRepository.activarMfa(usuario.id);
    }

    const accessToken = await this.tokenGenerator.generar({
      sub: usuario.id,
      username: usuario.username,
      rolId: usuario.rolId,
      empresaId: usuario.empresaId,
      tokenVersion: usuario.tokenVersion ?? 0,
    });

    return {
      requiereMfa: false,
      accessToken,
      tokenType: 'Bearer',
      usuario: {
        id: usuario.id,
        username: usuario.username,
        nombreCompleto: usuario.nombreCompleto,
        rolId: usuario.rolId,
        empresaId: usuario.empresaId,
        mfaHabilitado: true,
        mfaObligatorio: Boolean(usuario.mfaObligatorio),
      },
    };
  }
}
