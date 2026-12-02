import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

const ALFABETO_BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const PERIODO_SEGUNDOS = 30;
const DIGITOS = 6;

export function codificarBase32(buf: Buffer): string {
  let bits = 0;
  let valor = 0;
  let salida = '';
  for (const byte of buf) {
    valor = (valor << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      salida += ALFABETO_BASE32[(valor >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    salida += ALFABETO_BASE32[(valor << (5 - bits)) & 31];
  }
  return salida;
}

export function decodificarBase32(input: string): Buffer {
  const limpio = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let valor = 0;
  const bytes: number[] = [];
  for (const ch of limpio) {
    const idx = ALFABETO_BASE32.indexOf(ch);
    if (idx === -1) continue;
    valor = (valor << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((valor >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generarSecretoBase32(): string {
  return codificarBase32(randomBytes(20));
}

export function generarCodigoTotp(
  secretoBase32: string,
  timestampMs: number = Date.now(),
): string {
  const contador = Math.floor(timestampMs / 1000 / PERIODO_SEGUNDOS);
  const contadorBuf = Buffer.alloc(8);
  contadorBuf.writeBigUInt64BE(BigInt(contador));

  const clave = decodificarBase32(secretoBase32);
  const hmac = createHmac('sha1', clave).update(contadorBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binario =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const codigo = binario % 10 ** DIGITOS;
  return String(codigo).padStart(DIGITOS, '0');
}

export function verificarCodigoTotp(
  secretoBase32: string,
  codigoUsuario: string,
  timestampMs: number = Date.now(),
  ventana: number = 1,
): boolean {
  const limpio = codigoUsuario.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(limpio)) {
    return false;
  }
  const esperadoBuf = Buffer.from(limpio, 'utf8');
  for (let delta = -ventana; delta <= ventana; delta++) {
    const t = timestampMs + delta * PERIODO_SEGUNDOS * 1000;
    const generado = generarCodigoTotp(secretoBase32, t);
    const generadoBuf = Buffer.from(generado, 'utf8');
    if (timingSafeEqual(esperadoBuf, generadoBuf)) {
      return true;
    }
  }
  return false;
}

export function construirOtpAuthUrl(
  issuer: string,
  username: string,
  secretoBase32: string,
): string {
  const label = encodeURIComponent(`${issuer}:${username}`);
  const emisor = encodeURIComponent(issuer);
  return `otpauth://totp/${label}?secret=${secretoBase32}&issuer=${emisor}&algorithm=SHA1&digits=6&period=30`;
}

function derivarClaveAes256(claveBase: string): Buffer {
  return createHash('sha256')
    .update(`dashboard-mfa-aes256-v1:${claveBase}`)
    .digest();
}

export function cifrarSecretoMfa(textoPlano: string, claveBase: string): string {
  const key = derivarClaveAes256(claveBase);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const cifrado = Buffer.concat([
    cipher.update(textoPlano, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${cifrado.toString('base64')}`;
}

export function descifrarSecretoMfa(
  paquete: string,
  claveBase: string,
): string {
  const partes = paquete.split(':');
  if (partes.length !== 4 || partes[0] !== 'v1') {
    throw new Error('Formato de secreto MFA cifrado inválido');
  }
  const key = derivarClaveAes256(claveBase);
  const iv = Buffer.from(partes[1], 'base64');
  const tag = Buffer.from(partes[2], 'base64');
  const datos = Buffer.from(partes[3], 'base64');
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(datos), decipher.final()]).toString(
    'utf8',
  );
}
