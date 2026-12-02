import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';

import { AuthService } from '../../../domain/services/authService';

import type { LoginResponseDto } from '../../../application/dto/loginResponse.dto';
import {
  USUARIO_REPOSITORY,
  type UsuarioRepositoryPort,
} from '../../../application/ports/output/usuarioRepository.port';

import { CredencialesInvalidasException } from '../../../domain/exceptions/credencialesInvalidas.exception';
import type { UsuarioAutenticado } from '../../../../../shared/infrastructure/security/usuarioAutenticado';
import {
  establecerCookieSesion,
  limpiarCookieSesion,
} from '../../security/cookie.helper';
import { JwtAuthGuard } from '../guards/jwtAuthGuard';

import { LoginHttpRequestDto } from '../dto/loginHttpRequest.dto';

@Controller('auth')
export class LoginController {
  constructor(
    private readonly authService: AuthService,
    @Inject(USUARIO_REPOSITORY)
    private readonly usuarioRepository: UsuarioRepositoryPort,
  ) {}

  @Post('login')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() request: LoginHttpRequestDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResponseDto> {
    try {
      const resultado = await this.authService.login(request);
      if (!resultado.requiereMfa) {
        establecerCookieSesion(res, resultado.accessToken);
      }
      return resultado;
    } catch (error: unknown) {
      if (error instanceof CredencialesInvalidasException) {
        throw new UnauthorizedException('Credenciales inválidas');
      }

      throw error;
    }
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() req: Request & { user: UsuarioAutenticado },
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ mensaje: string }> {
    await this.usuarioRepository.incrementarTokenVersion(req.user.sub);
    limpiarCookieSesion(res);
    return { mensaje: 'Sesión cerrada correctamente' };
  }
}
