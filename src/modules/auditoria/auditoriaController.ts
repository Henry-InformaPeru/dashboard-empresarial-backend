import { Controller, Get, Query, UseGuards } from '@nestjs/common';

import { JwtAuthGuard } from '../auth/infrastructure/http/guards/jwtAuthGuard';
import { Roles } from '../../shared/infrastructure/decorators/roles.decorator';
import { RolesGuard } from '../../shared/infrastructure/guards/rolesGuard';
import { AuditoriaService } from './auditoria.service';

@Controller('auditoria')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(1)
export class AuditoriaController {
  constructor(private readonly auditoria: AuditoriaService) {}

  @Get()
  async listar(@Query('limite') limite?: string) {
    const n = limite ? Number.parseInt(limite, 10) : 100;
    const eventos = await this.auditoria.listarRecientes(
      Number.isFinite(n) ? n : 100,
    );
    return { total: eventos.length, eventos };
  }

  @Get('integridad')
  async verificarIntegridad() {
    return this.auditoria.verificarIntegridad();
  }
}
