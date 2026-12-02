import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

import type {
  TokenGeneratorPort,
  TokenPayload,
} from '../../../application/ports/output/tokenGenerator.port';

@Injectable()
export class JwtTokenGenerator implements TokenGeneratorPort {
  constructor(private readonly jwtService: JwtService) {}

  async generar(payload: TokenPayload): Promise<string> {
    return this.jwtService.signAsync({ ...payload, scope: 'session' });
  }

  async generarTemporalMfa(payload: TokenPayload): Promise<string> {
    return this.jwtService.signAsync(
      { ...payload, scope: 'mfa_pending' },
      { expiresIn: '5m' },
    );
  }

  async verificarTokenMfa(token: string): Promise<TokenPayload | null> {
    try {
      const payload = await this.jwtService.verifyAsync<TokenPayload>(token, {
        algorithms: ['HS256'],
      });
      if (payload.scope !== 'mfa_pending') {
        return null;
      }
      return payload;
    } catch {
      return null;
    }
  }
}
