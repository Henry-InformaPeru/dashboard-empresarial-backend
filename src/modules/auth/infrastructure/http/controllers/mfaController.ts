import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsNotEmpty, IsString, Matches } from 'class-validator';
import type { Request, Response } from 'express';

import type { LoginSesionExitosaDto } from '../../../application/dto/loginResponse.dto';
import { MfaService } from '../../../application/services/mfa.service';
import type { UsuarioAutenticado } from '../../../../../shared/infrastructure/security/usuarioAutenticado';
import { establecerCookieSesion } from '../../security/cookie.helper';
import { JwtAuthGuard } from '../guards/jwtAuthGuard';

class CodigoMfaHttpDto {
  @IsString()
  @Matches(/^\d{6}$/, { message: 'El código MFA debe tener 6 dígitos' })
  codigo!: string;
}

class VerificarMfaLoginHttpDto {
  @IsString()
  @IsNotEmpty()
  mfaToken!: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'El código MFA debe tener 6 dígitos' })
  codigo!: string;
}

@Controller('auth/mfa')
export class MfaController {
  constructor(private readonly mfaService: MfaService) {}

  @Post('configurar')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async configurar(@Req() req: Request & { user: UsuarioAutenticado }) {
    return this.mfaService.configurar(req.user.sub);
  }

  @Post('activar')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async activar(
    @Req() req: Request & { user: UsuarioAutenticado },
    @Body() body: CodigoMfaHttpDto,
  ) {
    return this.mfaService.activar(req.user.sub, body.codigo);
  }

  @Post('desactivar')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async desactivar(
    @Req() req: Request & { user: UsuarioAutenticado },
    @Body() body: CodigoMfaHttpDto,
  ) {
    return this.mfaService.desactivar(req.user.sub, body.codigo);
  }

  @Post('verificar')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async verificar(
    @Body() body: VerificarMfaLoginHttpDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginSesionExitosaDto> {
    const resultado = await this.mfaService.verificarLogin(
      body.mfaToken,
      body.codigo,
    );
    establecerCookieSesion(res, resultado.accessToken);
    return resultado;
  }
}
