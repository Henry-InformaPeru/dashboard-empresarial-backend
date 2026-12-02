import {
  BadRequestException,
  UnauthorizedException,
  type CallHandler,
  type ExecutionContext,
} from '@nestjs/common';
import { lastValueFrom, of, throwError } from 'rxjs';

import { AuditoriaInterceptor } from './auditoria.interceptor';
import type { AuditoriaService } from './auditoria.service';

function crearContextoHttp(
  method: string,
  originalUrl: string,
  body?: Record<string, unknown>,
): ExecutionContext {
  const req = {
    method,
    originalUrl,
    url: originalUrl,
    ip: '127.0.0.1',
    body,
  };
  const res = { statusCode: 200 };

  return {
    getType: () => 'http',
    switchToHttp: () => ({
      getRequest: () => req,
      getResponse: () => res,
    }),
  } as unknown as ExecutionContext;
}

describe('AuditoriaInterceptor', () => {
  it('preserva UnauthorizedException (401) y registra codigoHttp=401 sin convertirlo en 500', async () => {
    const registrar = jest.fn().mockResolvedValue(undefined);
    const interceptor = new AuditoriaInterceptor({
      registrar,
    } as unknown as AuditoriaService);

    const ctx = crearContextoHttp('POST', '/auth/login', {
      username: 'prueba',
      password: 'incorrecta',
    });
    const next: CallHandler = {
      handle: () =>
        throwError(() => new UnauthorizedException('Credenciales inválidas')),
    };

    await expect(lastValueFrom(interceptor.intercept(ctx, next))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    expect(registrar).toHaveBeenCalledTimes(1);
    expect(registrar).toHaveBeenCalledWith(
      expect.objectContaining({
        accion: 'POST /auth/login',
        codigoHttp: 401,
        actorUsername: 'prueba',
      }),
    );
  });

  it('preserva BadRequestException (400) y registra codigoHttp=400', async () => {
    const registrar = jest.fn().mockResolvedValue(undefined);
    const interceptor = new AuditoriaInterceptor({
      registrar,
    } as unknown as AuditoriaService);

    const ctx = crearContextoHttp('POST', '/usuarios', { username: 'nuevo' });
    const next: CallHandler = {
      handle: () => throwError(() => new BadRequestException('Datos inválidos')),
    };

    await expect(lastValueFrom(interceptor.intercept(ctx, next))).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(registrar).toHaveBeenCalledWith(
      expect.objectContaining({ codigoHttp: 400 }),
    );
  });

  it('no audita peticiones GET', async () => {
    const registrar = jest.fn().mockResolvedValue(undefined);
    const interceptor = new AuditoriaInterceptor({
      registrar,
    } as unknown as AuditoriaService);

    const ctx = crearContextoHttp('GET', '/health');
    const next: CallHandler = { handle: () => of({ ok: true }) };

    await expect(lastValueFrom(interceptor.intercept(ctx, next))).resolves.toEqual({
      ok: true,
    });
    expect(registrar).not.toHaveBeenCalled();
  });
});
