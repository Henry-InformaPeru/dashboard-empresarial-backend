import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';

import { CredencialesInvalidasException } from '../../domain/exceptions/credencialesInvalidas.exception';

import type { LoginRequestDto } from '../dto/loginRequest.dto';
import type { LoginResponseDto } from '../dto/loginResponse.dto';

import {
  USUARIO_REPOSITORY,
  type UsuarioRepositoryPort,
} from '../ports/output/usuarioRepository.port';

import {
  PASSWORD_HASHER,
  type PasswordHasherPort,
} from '../ports/output/passwordHasher.port';

import {
  TOKEN_GENERATOR,
  type TokenGeneratorPort,
} from '../ports/output/tokenGenerator.port';
import { MfaService } from '../services/mfa.service';

const MAX_INTENTOS_FALLIDOS = 5;
const DURACION_BLOQUEO_MS = 15 * 60 * 1000;

@Injectable()
export class LoginUseCase {
  constructor(
    @Inject(USUARIO_REPOSITORY)
    private readonly usuarioRepository: UsuarioRepositoryPort,

    @Inject(PASSWORD_HASHER)
    private readonly passwordHasher: PasswordHasherPort,

    @Inject(TOKEN_GENERATOR)
    private readonly tokenGenerator: TokenGeneratorPort,

    private readonly mfaService: MfaService,
  ) {}

  async ejecutar(request: LoginRequestDto): Promise<LoginResponseDto> {
    const usuario = await this.usuarioRepository.buscarPorUsername(
      request.username,
    );

    if (!usuario || usuario.estado !== 'ACTIVO') {
      throw new CredencialesInvalidasException();
    }

    const ahora = new Date();
    if (usuario.bloqueadoHasta && usuario.bloqueadoHasta > ahora) {
      const minutosRestantes = Math.max(
        1,
        Math.ceil((usuario.bloqueadoHasta.getTime() - ahora.getTime()) / 60000),
      );
      throw new UnauthorizedException(
        `Cuenta bloqueada temporalmente por múltiples intentos fallidos. Intenta nuevamente en ${minutosRestantes} minuto(s).`,
      );
    }

    const passwordValido = await this.passwordHasher.verificar(
      request.password,
      usuario.passwordHash,
    );

    if (!passwordValido) {
      const nuevosIntentos = (usuario.intentosFallidos ?? 0) + 1;
      const bloqueadoHasta =
        nuevosIntentos >= MAX_INTENTOS_FALLIDOS
          ? new Date(ahora.getTime() + DURACION_BLOQUEO_MS)
          : null;
      await this.usuarioRepository.registrarIntentoFallido(
        usuario.id,
        nuevosIntentos,
        bloqueadoHasta,
      );
      throw new CredencialesInvalidasException();
    }

    if ((usuario.intentosFallidos ?? 0) > 0 || usuario.bloqueadoHasta) {
      await this.usuarioRepository.limpiarIntentosFallidos(usuario.id);
    }

    const payload = {
      sub: usuario.id,
      username: usuario.username,
      rolId: usuario.rolId,
      empresaId: usuario.empresaId,
      tokenVersion: usuario.tokenVersion ?? 0,
    };

    // 1) Si MFA ya está habilitado, solicita código TOTP de 6 dígitos
    if (usuario.mfaHabilitado && usuario.mfaSecretoCifrado) {
      const mfaToken = await this.tokenGenerator.generarTemporalMfa(payload);
      return {
        requiereMfa: true,
        requiereConfigurarMfa: false,
        mfaToken,
      };
    }

    // 2) Si el Administrador marcó MFA obligatorio y aún no lo configuró, genera QR automáticamente en el primer login
    if (usuario.mfaObligatorio) {
      const setup = await this.mfaService.configurar(usuario.id);
      const mfaToken = await this.tokenGenerator.generarTemporalMfa(payload);
      return {
        requiereMfa: true,
        requiereConfigurarMfa: true,
        mfaToken,
        qrDataUrl: setup.qrDataUrl,
        secretoManual: setup.secretoManual,
      };
    }

    const accessToken = await this.tokenGenerator.generar(payload);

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
        mfaHabilitado: false,
        mfaObligatorio: false,
      },
    };
  }
}
