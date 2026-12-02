import type { Usuario } from '../../../domain/entities/usuario.entity';
import { UsuarioOrmEntity } from '../entities/usuarioOrm.entity';

export class UsuarioMapper {
  static toDomain(entity: UsuarioOrmEntity): Usuario {
    return {
      id: entity.id,
      empresaId: entity.empresaId,
      rolId: entity.rolId,
      username: entity.username,
      email: entity.email,
      nombreCompleto: entity.nombreCompleto,
      passwordHash: entity.passwordHash,
      estado: entity.estado,
      fechaCreacion: entity.fechaCreacion,
      tokenVersion: entity.tokenVersion ?? 0,
      intentosFallidos: entity.intentosFallidos ?? 0,
      bloqueadoHasta: entity.bloqueadoHasta ?? null,
      mfaHabilitado: entity.mfaHabilitado ?? false,
      mfaObligatorio: entity.mfaObligatorio ?? false,
      mfaSecretoCifrado: entity.mfaSecretoCifrado ?? null,
    };
  }
}
