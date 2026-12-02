import type { Usuario } from '../../../domain/entities/usuario.entity';
import type { PerfilUsuarioDto } from '../../dto/perfilUsuario.dto';

export const USUARIO_REPOSITORY = Symbol('USUARIO_REPOSITORY');

export interface UsuarioRepositoryPort {
  buscarPorUsername(username: string): Promise<Usuario | null>;
  buscarPorIdConMfa(id: number): Promise<Usuario | null>;
  buscarPerfilPorId(
    id: number,
  ): Promise<(PerfilUsuarioDto & { estado: string }) | null>;
  registrarIntentoFallido(
    id: number,
    intentosFallidos: number,
    bloqueadoHasta: Date | null,
  ): Promise<void>;
  limpiarIntentosFallidos(id: number): Promise<void>;
  incrementarTokenVersion(id: number): Promise<void>;
  guardarSecretoMfa(id: number, secretoCifrado: string): Promise<void>;
  activarMfa(id: number): Promise<void>;
  desactivarMfa(id: number): Promise<void>;
}
