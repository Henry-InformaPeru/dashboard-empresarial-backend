import type { CookieOptions, Response } from 'express';

export const NOMBRE_COOKIE_SESION = 'access_token';
const UNA_HORA_MS = 60 * 60 * 1000;

export function opcionesCookieSesion(): CookieOptions {
  const secureEnv = process.env.COOKIE_SECURE;
  const secure =
    secureEnv !== undefined && secureEnv !== ''
      ? secureEnv === 'true'
      : process.env.NODE_ENV === 'production' ||
        process.env.TRUST_PROXY === 'true';

  const sameSiteRaw = (process.env.COOKIE_SAME_SITE || 'lax').toLowerCase();
  const sameSite: 'lax' | 'strict' | 'none' =
    sameSiteRaw === 'strict' || sameSiteRaw === 'none' ? sameSiteRaw : 'lax';

  const domain = (process.env.COOKIE_DOMAIN || '').trim() || undefined;

  return {
    httpOnly: true,
    secure,
    sameSite,
    path: '/',
    maxAge: UNA_HORA_MS,
    ...(domain ? { domain } : {}),
  };
}

export function establecerCookieSesion(res: Response, token: string): void {
  res.cookie(NOMBRE_COOKIE_SESION, token, opcionesCookieSesion());
}

export function limpiarCookieSesion(res: Response): void {
  const { maxAge: _ignorado, ...opts } = opcionesCookieSesion();
  void _ignorado;
  res.clearCookie(NOMBRE_COOKIE_SESION, opts);
}
