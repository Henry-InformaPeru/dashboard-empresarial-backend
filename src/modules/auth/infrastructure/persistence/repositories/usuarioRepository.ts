import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import type { Usuario } from '../../../domain/entities/usuario.entity';
import type { UsuarioRepositoryPort } from '../../../application/ports/output/usuarioRepository.port';

import { UsuarioOrmEntity } from '../entities/usuarioOrm.entity';
import { UsuarioMapper } from '../mappers/usuarioMapper';
import { PerfilUsuarioDto } from '../../../application/dto/perfilUsuario.dto';

@Injectable()
export class UsuarioRepository implements UsuarioRepositoryPort {
  constructor(
    @InjectRepository(UsuarioOrmEntity)
    private readonly repository: Repository<UsuarioOrmEntity>,
  ) {}

  async buscarPorUsername(username: string): Promise<Usuario | null> {
    const usuario = await this.repository
      .createQueryBuilder('usuario')
      .addSelect('usuario.passwordHash')
      .addSelect('usuario.mfaSecretoCifrado')
      // Sin distinguir mayúsculas, como hacía SQL Server por su collation
      .where('LOWER(usuario.username) = LOWER(:username)', { username })
      .getOne();

    return usuario ? UsuarioMapper.toDomain(usuario) : null;
  }

  async buscarPorIdConMfa(id: number): Promise<Usuario | null> {
    const usuario = await this.repository
      .createQueryBuilder('usuario')
      .addSelect('usuario.mfaSecretoCifrado')
      .where('usuario.id = :id', { id })
      .getOne();

    return usuario ? UsuarioMapper.toDomain(usuario) : null;
  }

  async buscarPorId(id: number): Promise<Usuario | null> {
    const usuario = await this.repository.findOne({
      where: { id },
    });

    return usuario ? UsuarioMapper.toDomain(usuario) : null;
  }

  async buscarPerfilPorId(
    id: number,
  ): Promise<(PerfilUsuarioDto & { estado: string }) | null> {
    const usuario = await this.repository.findOne({
      where: { id },
    });

    if (!usuario) {
      return null;
    }

    return {
      id: usuario.id,
      username: usuario.username,
      nombreCompleto: usuario.nombreCompleto,
      rolId: usuario.rolId,
      empresaId: usuario.empresaId,
      mfaHabilitado: usuario.mfaHabilitado ?? false,
      mfaObligatorio: usuario.mfaObligatorio ?? false,
      estado: usuario.estado,
    };
  }

  async registrarIntentoFallido(
    id: number,
    intentosFallidos: number,
    bloqueadoHasta: Date | null,
  ): Promise<void> {
    await this.repository.update(id, { intentosFallidos, bloqueadoHasta });
  }

  async limpiarIntentosFallidos(id: number): Promise<void> {
    await this.repository.update(id, {
      intentosFallidos: 0,
      bloqueadoHasta: null,
    });
  }

  async incrementarTokenVersion(id: number): Promise<void> {
    await this.repository
      .createQueryBuilder()
      .update(UsuarioOrmEntity)
      .set({ tokenVersion: () => 'token_version + 1' })
      .where('id_usuario = :id', { id })
      .execute();
  }

  async guardarSecretoMfa(id: number, secretoCifrado: string): Promise<void> {
    await this.repository.update(id, { mfaSecretoCifrado: secretoCifrado });
  }

  async activarMfa(id: number): Promise<void> {
    await this.repository.update(id, { mfaHabilitado: true });
  }

  async desactivarMfa(id: number): Promise<void> {
    await this.repository.update(id, {
      mfaHabilitado: false,
      mfaSecretoCifrado: null,
    });
  }
}
