export interface LoginSesionExitosaDto {
  requiereMfa?: false;
  accessToken: string;
  tokenType: 'Bearer';
  usuario: {
    id: number;
    username: string;
    nombreCompleto: string | null;
    rolId: number | null;
    empresaId: number | null;
    mfaHabilitado: boolean;
    mfaObligatorio: boolean;
  };
}

export interface LoginRequiereMfaDto {
  requiereMfa: true;
  requiereConfigurarMfa: boolean;
  mfaToken: string;
  qrDataUrl?: string;
  secretoManual?: string;
}

export type LoginResponseDto = LoginSesionExitosaDto | LoginRequiereMfaDto;
