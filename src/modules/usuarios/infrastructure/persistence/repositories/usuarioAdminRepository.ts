import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import {
  type DatosNuevoUsuario,
  type UsuarioAdminRepositoryPort,
} from '../../../application/ports/output/usuarioAdminRepository.port';

import type { Usuario } from '../../../../auth/domain/entities/usuario.entity';

import { UsuarioOrmEntity } from '../../../../auth/infrastructure/persistence/entities/usuarioOrm.entity';
import {
  exigirCupoEnTransaccion,
  type CupoExigido,
} from '../../../../licencias/licencias.service';

@Injectable()
export class UsuarioAdminRepository implements UsuarioAdminRepositoryPort {
  constructor(
    @InjectRepository(UsuarioOrmEntity)
    private readonly repository: Repository<UsuarioOrmEntity>,
  ) {}

  async buscarPorUsername(username: string): Promise<Usuario | null> {
    // Sin distinguir mayúsculas, como hacía SQL Server por su collation
    const usuario = await this.repository
      .createQueryBuilder('usuario')
      .where('LOWER(usuario.username) = LOWER(:username)', { username })
      .getOne();

    if (!usuario) {
      return null;
    }

    return {
      id: usuario.id,
      empresaId: usuario.empresaId,
      rolId: usuario.rolId,
      username: usuario.username,
      email: usuario.email,
      nombreCompleto: usuario.nombreCompleto,
      passwordHash: '',
      estado: usuario.estado,
      fechaCreacion: usuario.fechaCreacion,
    };
  }

  async crear(
    datos: DatosNuevoUsuario,
    cupo: CupoExigido | null = null,
  ): Promise<Usuario> {
    try {
      // Con cupo: candado por empresa + recuento + alta en la misma transacción (dos altas simultáneas no pasan con el último cupo)
      const creado = await this.repository.manager.transaction(
        async (manager) => {
          await exigirCupoEnTransaccion(manager, cupo);
          const nuevo = manager.create(UsuarioOrmEntity, {
            empresaId: datos.empresaId,
            rolId: datos.rolId,
            username: datos.username,
            email: datos.email,
            nombreCompleto: datos.nombreCompleto,
            passwordHash: datos.passwordHash,
            estado: 'ACTIVO',
            mfaHabilitado: false,
            mfaObligatorio: Boolean(datos.mfaObligatorio),
          });
          return manager.save(nuevo);
        },
      );

      return {
        id: creado.id,
        empresaId: creado.empresaId,
        rolId: creado.rolId,
        username: creado.username,
        email: creado.email,
        nombreCompleto: creado.nombreCompleto,
        passwordHash: '',
        estado: creado.estado,
        fechaCreacion: creado.fechaCreacion,
        mfaHabilitado: false,
        mfaObligatorio: Boolean(creado.mfaObligatorio),
      };
    } catch (error: unknown) {
      if (this.esErrorDuplicado(error)) {
        throw new ConflictException('El nombre de usuario ya está registrado');
      }

      throw error;
    }
  }

  private esErrorDuplicado(error: unknown): boolean {
    if (typeof error !== 'object' || error === null) {
      return false;
    }

    const candidato = error as {
      code?: string;
      driverError?: {
        code?: string;
      };
    };

    const codigo = candidato.code ?? candidato.driverError?.code;

    // PostgreSQL: 23505 = unique_violation
    return codigo === '23505';
  }

  async buscarPorId(id: number): Promise<Usuario | null> {
    const usuario = await this.repository.findOne({ where: { id } });
    if (!usuario) return null;

    return {
      id: usuario.id,
      empresaId: usuario.empresaId,
      rolId: usuario.rolId,
      username: usuario.username,
      email: usuario.email,
      nombreCompleto: usuario.nombreCompleto,
      passwordHash: '',
      estado: usuario.estado,
      fechaCreacion: usuario.fechaCreacion,
      mfaHabilitado: usuario.mfaHabilitado ?? false,
      mfaObligatorio: usuario.mfaObligatorio ?? false,
    };
  }

  async listarTodos(): Promise<Usuario[]> {
    const usuarios = await this.repository.find();
    return usuarios.map((usuario) => ({
      id: usuario.id,
      empresaId: usuario.empresaId,
      rolId: usuario.rolId,
      username: usuario.username,
      email: usuario.email,
      nombreCompleto: usuario.nombreCompleto,
      passwordHash: '',
      estado: usuario.estado,
      fechaCreacion: usuario.fechaCreacion,
      mfaHabilitado: usuario.mfaHabilitado ?? false,
      mfaObligatorio: usuario.mfaObligatorio ?? false,
    }));
  }

  async actualizarEstado(
    id: number,
    estado: string,
    cupo: CupoExigido | null = null,
  ): Promise<void> {
    if (!cupo) {
      if (estado === 'INACTIVO') {
        await this.repository
          .createQueryBuilder()
          .update(UsuarioOrmEntity)
          .set({ estado, tokenVersion: () => 'token_version + 1' })
          .where('id_usuario = :id', { id })
          .execute();
        return;
      }
      await this.repository.update(id, { estado });
      return;
    }
    // Reactivar ocupa cupo: candado por empresa + recuento + cambio en la misma transacción
    await this.repository.manager.transaction(async (manager) => {
      await exigirCupoEnTransaccion(manager, cupo);
      await manager.update(UsuarioOrmEntity, id, { estado });
    });
  }

  async actualizarPasswordHash(
    id: number,
    passwordHash: string,
  ): Promise<void> {
    // Al cambiar contraseña se incrementa token_version para revocar de inmediato sesiones previas (B-07)
    await this.repository
      .createQueryBuilder()
      .update(UsuarioOrmEntity)
      .set({
        passwordHash,
        tokenVersion: () => 'token_version + 1',
        intentosFallidos: 0,
        bloqueadoHasta: null,
      })
      .where('id_usuario = :id', { id })
      .execute();
  }

  async actualizarMfa(
    id: number,
    mfaObligatorio: boolean,
    resetearMfa: boolean,
  ): Promise<void> {
    if (resetearMfa) {
      await this.repository
        .createQueryBuilder()
        .update(UsuarioOrmEntity)
        .set({
          mfaObligatorio,
          mfaHabilitado: false,
          mfaSecretoCifrado: null,
          tokenVersion: () => 'token_version + 1',
        })
        .where('id_usuario = :id', { id })
        .execute();
      return;
    }
    await this.repository.update(id, { mfaObligatorio });
  }

  async desactivarMfa(id: number): Promise<void> {
    await this.actualizarMfa(id, false, true);
  }

  async eliminar(id: number): Promise<void> {
    await this.repository.delete(id);
  }
}
