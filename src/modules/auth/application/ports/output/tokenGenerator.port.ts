export interface TokenPayload {
  sub: number;
  username: string;
  rolId: number | null;
  empresaId: number | null;
  tokenVersion: number;
  scope?: 'session' | 'mfa_pending';
}

export const TOKEN_GENERATOR = Symbol('TOKEN_GENERATOR');

export interface TokenGeneratorPort {
  generar(payload: TokenPayload): Promise<string>;
  generarTemporalMfa(payload: TokenPayload): Promise<string>;
  verificarTokenMfa(token: string): Promise<TokenPayload | null>;
}
