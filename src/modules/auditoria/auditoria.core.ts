import { createHash } from 'node:crypto';

export const HASH_GENESIS = '0'.repeat(64);

const CLAVES_SENSIBLES = new Set([
  'password',
  'passwordhash',
  'password_hash',
  'accesstoken',
  'access_token',
  'mfatoken',
  'mfa_token',
  'codigo',
  'secreto',
  'secretomanual',
  'mfasecretocifrado',
  'token',
]);

export interface DatosHashAuditoria {
  hashPrevio: string;
  fechaIso: string;
  actorId: number | null;
  actorUsername: string | null;
  accion: string;
  metodoHttp: string;
  ruta: string;
  codigoHttp: number;
  detalle: Record<string, unknown> | null;
}

export function calcularHashEvento(datos: DatosHashAuditoria): string {
  const canonico = JSON.stringify([
    datos.hashPrevio,
    datos.fechaIso,
    datos.actorId,
    datos.actorUsername,
    datos.accion,
    datos.metodoHttp,
    datos.ruta,
    datos.codigoHttp,
    datos.detalle ? ordenarClaves(datos.detalle) : null,
  ]);
  return createHash('sha256').update(canonico, 'utf8').digest('hex');
}

function ordenarClaves(valor: unknown): unknown {
  if (Array.isArray(valor)) {
    return valor.map(ordenarClaves);
  }
  if (valor !== null && typeof valor === 'object') {
    const obj = valor as Record<string, unknown>;
    const ordenado: Record<string, unknown> = {};
    for (const k of Object.keys(obj).sort()) {
      ordenado[k] = ordenarClaves(obj[k]);
    }
    return ordenado;
  }
  return valor;
}

export function sanitizarDetalle(
  cuerpo: unknown,
): Record<string, unknown> | null {
  if (!cuerpo || typeof cuerpo !== 'object' || Array.isArray(cuerpo)) {
    return null;
  }
  const resultado: Record<string, unknown> = {};
  for (const [clave, valor] of Object.entries(
    cuerpo as Record<string, unknown>,
  )) {
    if (CLAVES_SENSIBLES.has(clave.toLowerCase())) {
      resultado[clave] = '[REDACTADO]';
    } else if (valor && typeof valor === 'object' && !Array.isArray(valor)) {
      resultado[clave] = sanitizarDetalle(valor);
    } else if (typeof valor === 'string' && valor.length > 300) {
      resultado[clave] = valor.slice(0, 300) + '…';
    } else {
      resultado[clave] = valor;
    }
  }
  return Object.keys(resultado).length > 0 ? resultado : null;
}
