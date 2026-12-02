import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import {
  calcularHashEvento,
  HASH_GENESIS,
  sanitizarDetalle,
} from './auditoria.core';
import { AuditoriaOrmEntity } from './auditoriaOrm.entity';

const CANDADO_CADENA_AUDITORIA = 94827163;

export interface EventoAuditoriaInput {
  actorId: number | null;
  actorUsername: string | null;
  actorRolId: number | null;
  accion: string;
  metodoHttp: string;
  ruta: string;
  codigoHttp: number;
  ipOrigen: string | null;
  detalle?: unknown;
}

@Injectable()
export class AuditoriaService {
  private readonly logger = new Logger('Auditoria');

  constructor(
    @InjectRepository(AuditoriaOrmEntity)
    private readonly repo: Repository<AuditoriaOrmEntity>,
  ) {}

  async registrar(entrada: EventoAuditoriaInput): Promise<void> {
    const detalleLimpio = sanitizarDetalle(entrada.detalle);
    const fechaEvento = new Date();
    const fechaIso = fechaEvento.toISOString();

    try {
      await this.repo.manager.transaction(async (manager) => {
        await manager.query('SELECT pg_advisory_xact_lock($1)', [
          CANDADO_CADENA_AUDITORIA,
        ]);

        const ultimo = await manager
          .createQueryBuilder(AuditoriaOrmEntity, 'a')
          .orderBy('a.id', 'DESC')
          .limit(1)
          .getOne();

        const hashPrevio = ultimo?.hashEvento ?? HASH_GENESIS;
        const hashEvento = calcularHashEvento({
          hashPrevio,
          fechaIso,
          actorId: entrada.actorId,
          actorUsername: entrada.actorUsername,
          accion: entrada.accion,
          metodoHttp: entrada.metodoHttp,
          ruta: entrada.ruta,
          codigoHttp: entrada.codigoHttp,
          detalle: detalleLimpio,
        });

        const registro = manager.create(AuditoriaOrmEntity, {
          fechaEvento,
          actorId: entrada.actorId,
          actorUsername: entrada.actorUsername,
          actorRolId: entrada.actorRolId,
          accion: entrada.accion.slice(0, 100),
          metodoHttp: entrada.metodoHttp.slice(0, 10),
          ruta: entrada.ruta.slice(0, 255),
          codigoHttp: entrada.codigoHttp,
          ipOrigen: entrada.ipOrigen ? entrada.ipOrigen.slice(0, 64) : null,
          detalle: detalleLimpio,
          hashPrevio,
          hashEvento,
        });

        await manager.save(registro);
      });
    } catch (error: unknown) {
      this.logger.warn(
        `No se pudo persistir evento de auditoría (${entrada.accion}): ${error instanceof Error ? error.message : 'error'}`,
      );
    }
  }

  async listarRecientes(limite = 100): Promise<AuditoriaOrmEntity[]> {
    const tope = Math.min(Math.max(limite, 1), 500);
    return this.repo.find({
      order: { id: 'DESC' },
      take: tope,
    });
  }

  async verificarIntegridad(): Promise<{
    valida: boolean;
    totalVerificados: number;
    primerIdInvalido: string | null;
  }> {
    const eventos = await this.repo.find({ order: { id: 'ASC' } });
    let hashEsperadoPrevio = HASH_GENESIS;

    for (const ev of eventos) {
      if (ev.hashPrevio !== hashEsperadoPrevio) {
        return {
          valida: false,
          totalVerificados: eventos.length,
          primerIdInvalido: ev.id,
        };
      }
      const recalculado = calcularHashEvento({
        hashPrevio: ev.hashPrevio,
        fechaIso: ev.fechaEvento.toISOString(),
        actorId: ev.actorId,
        actorUsername: ev.actorUsername,
        accion: ev.accion,
        metodoHttp: ev.metodoHttp,
        ruta: ev.ruta,
        codigoHttp: ev.codigoHttp,
        detalle: ev.detalle,
      });
      if (recalculado !== ev.hashEvento) {
        return {
          valida: false,
          totalVerificados: eventos.length,
          primerIdInvalido: ev.id,
        };
      }
      hashEsperadoPrevio = ev.hashEvento;
    }

    return {
      valida: true,
      totalVerificados: eventos.length,
      primerIdInvalido: null,
    };
  }
}
