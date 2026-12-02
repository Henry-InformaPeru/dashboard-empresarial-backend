import {
  cifrarSecretoMfa,
  construirOtpAuthUrl,
  descifrarSecretoMfa,
  generarCodigoTotp,
  generarSecretoBase32,
  verificarCodigoTotp,
} from './totp.util';

describe('totp.util (MFA RFC 6238 y cifrado AES-256-GCM)', () => {
  it('genera códigos TOTP de 6 dígitos deterministas y los valida en ventana ±1', () => {
    const secreto = generarSecretoBase32();
    expect(secreto).toMatch(/^[A-Z2-7]{32}$/);

    const t = 1_760_000_000_000;
    const codigo = generarCodigoTotp(secreto, t);
    expect(codigo).toMatch(/^\d{6}$/);

    expect(verificarCodigoTotp(secreto, codigo, t)).toBe(true);
    expect(verificarCodigoTotp(secreto, codigo, t + 30_000)).toBe(true);
    expect(verificarCodigoTotp(secreto, codigo, t - 30_000)).toBe(true);
    expect(verificarCodigoTotp(secreto, codigo, t + 90_000)).toBe(false);
    expect(verificarCodigoTotp(secreto, 'abcdef', t)).toBe(false);
  });

  it('construye URI otpauth estándar', () => {
    const uri = construirOtpAuthUrl('Sulotec', 'admin', 'JBSWY3DPEHPK3PXP');
    expect(uri).toContain('otpauth://totp/');
    expect(uri).toContain('secret=JBSWY3DPEHPK3PXP');
    expect(uri).toContain('digits=6');
    expect(uri).toContain('period=30');
  });

  it('cifra y descifra secretos MFA con AES-256-GCM y rechaza alteraciones', () => {
    const secreto = generarSecretoBase32();
    const clave = 'clave-secreta-de-prueba-con-mas-de-32-caracteres';
    const cifrado = cifrarSecretoMfa(secreto, clave);

    expect(cifrado.startsWith('v1:')).toBe(true);
    expect(cifrado).not.toContain(secreto);
    expect(descifrarSecretoMfa(cifrado, clave)).toBe(secreto);

    const partes = cifrado.split(':');
    partes[3] = (partes[3][0] === 'A' ? 'B' : 'A') + partes[3].slice(1);
    const alterado = partes.join(':');

    expect(() => descifrarSecretoMfa(cifrado, 'otra-clave-distinta')).toThrow();
    expect(() => descifrarSecretoMfa(alterado, clave)).toThrow();
  });
});
