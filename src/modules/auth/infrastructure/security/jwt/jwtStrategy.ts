import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';

import { AccesoActualService } from '../../../../../shared/infrastructure/security/accesoActualService';
import type { UsuarioAutenticado } from '../../../../../shared/infrastructure/security/usuarioAutenticado';
import { NOMBRE_COOKIE_SESION } from '../cookie.helper';

function extraerJwtDesdeCookieOHeader(req: Request): string | null {
  const rawCookies: unknown = (req as { cookies?: unknown }).cookies;
  if (rawCookies && typeof rawCookies === 'object') {
    const desdeCookie = (rawCookies as Record<string, unknown>)[
      NOMBRE_COOKIE_SESION
    ];
    if (typeof desdeCookie === 'string' && desdeCookie.length > 0) {
      return desdeCookie;
    }
  }
  return ExtractJwt.fromAuthHeaderAsBearerToken()(req);
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    configService: ConfigService,
    private readonly accesoActualService: AccesoActualService,
  ) {
    super({
      jwtFromRequest: extraerJwtDesdeCookieOHeader,
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
      algorithms: ['HS256'],
    });
  }

  async validate(payload: {
    sub?: unknown;
    tokenVersion?: unknown;
    scope?: unknown;
  }): Promise<UsuarioAutenticado> {
    if (
      typeof payload.sub !== 'number' ||
      !Number.isSafeInteger(payload.sub) ||
      payload.sub <= 0
    ) {
      throw new UnauthorizedException();
    }

    // Un token temporal de verificación MFA no puede operar como sesión activa
    if (payload.scope === 'mfa_pending') {
      throw new UnauthorizedException();
    }

    const usuario = await this.accesoActualService.obtenerPorId(payload.sub);

    if (!usuario) {
      throw new UnauthorizedException();
    }

    // Revocación instantánea de sesiones (B-07): al cambiar clave, cerrar sesión o desactivar se incrementa token_version
    const versionEnToken =
      typeof payload.tokenVersion === 'number' ? payload.tokenVersion : 0;
    if (versionEnToken !== (usuario.tokenVersion ?? 0)) {
      throw new UnauthorizedException();
    }

    return {
      sub: usuario.id,
      username: usuario.username,
      rolId: usuario.rolId,
      empresaId: usuario.empresaId,
    };
  }
}
