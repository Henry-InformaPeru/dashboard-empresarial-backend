import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { IsBoolean, IsOptional } from 'class-validator';

import { JwtAuthGuard } from '../../../../auth/infrastructure/http/guards/jwtAuthGuard';
import { RolesGuard } from '../../../../../shared/infrastructure/guards/rolesGuard';
import { Roles } from '../../../../../shared/infrastructure/decorators/roles.decorator';
import {
  USUARIO_ADMIN_REPOSITORY,
  type UsuarioAdminRepositoryPort,
} from '../../../application/ports/output/usuarioAdminRepository.port';

class ActualizarMfaUsuarioHttpDto {
  @IsBoolean()
  exigirMfa!: boolean;

  @IsOptional()
  @IsBoolean()
  resetearMfa?: boolean;
}

@Controller('usuarios')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ResetearMfaUsuarioController {
  constructor(
    @Inject(USUARIO_ADMIN_REPOSITORY)
    private readonly usuarioRepository: UsuarioAdminRepositoryPort,
  ) {}

  @Patch(':id/mfa')
  @Roles(1)
  @HttpCode(HttpStatus.OK)
  async actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: ActualizarMfaUsuarioHttpDto,
  ): Promise<{ mensaje: string }> {
    const usuario = await this.usuarioRepository.buscarPorId(id);
    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado');
    }
    const resetear = Boolean(body.resetearMfa);
    await this.usuarioRepository.actualizarMfa(id, body.exigirMfa, resetear);
    return {
      mensaje: resetear
        ? 'Configuración MFA restablecida correctamente'
        : 'Configuración MFA actualizada correctamente',
    };
  }

  @Delete(':id/mfa')
  @Roles(1)
  @HttpCode(HttpStatus.OK)
  async ejecutar(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ mensaje: string }> {
    const usuario = await this.usuarioRepository.buscarPorId(id);
    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado');
    }
    await this.usuarioRepository.desactivarMfa(id);
    return { mensaje: 'MFA restablecido correctamente para el usuario' };
  }
}
