import {
  HttpException,
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';

import type { UsuarioAutenticado } from '../../shared/infrastructure/security/usuarioAutenticado';
import { AuditoriaService } from './auditoria.service';

const METODOS_AUDITADOS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

@Injectable()
export class AuditoriaInterceptor implements NestInterceptor {
  constructor(private readonly auditoria: AuditoriaService) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const req = context
      .switchToHttp()
      .getRequest<Request & { user?: UsuarioAutenticado }>();
    const res = context.switchToHttp().getResponse<Response>();
    const metodo = (req.method || '').toUpperCase();

    if (!METODOS_AUDITADOS.has(metodo)) {
      return next.handle();
    }

    const ruta = String(req.originalUrl || req.url || '').split('?')[0];
    const ipOrigen = req.ip || req.socket?.remoteAddress || null;
    const accion = `${metodo} ${ruta}`;

    const grabar = (codigoHttp: number) => {
      try {
        const actor = req.user;
        const body = req.body as Record<string, unknown> | undefined;
        const usernameFallback =
          typeof body?.username === 'string' ? body.username.trim() : null;

        void this.auditoria.registrar({
          actorId: actor?.sub ?? null,
          actorUsername: actor?.username ?? usernameFallback,
          actorRolId: actor?.rolId ?? null,
          accion,
          metodoHttp: metodo,
          ruta,
          codigoHttp,
          ipOrigen,
          detalle: body,
        });
      } catch {
        // La auditoría nunca debe interrumpir ni reemplazar la respuesta HTTP original
      }
    };

    return next.handle().pipe(
      tap({
        next: () => grabar(res.statusCode || 200),
        error: (err: unknown) => {
          let status = 500;
          if (err instanceof HttpException) {
            status = err.getStatus();
          } else if (
            typeof err === 'object' &&
            err !== null &&
            'getStatus' in err &&
            typeof (err as { getStatus?: unknown }).getStatus === 'function'
          ) {
            try {
              const s = (err as { getStatus: () => unknown }).getStatus();
              if (typeof s === 'number') status = s;
            } catch {
              status = 500;
            }
          }
          grabar(status);
        },
      }),
    );
  }
}
