import {
  calcularHashEvento,
  HASH_GENESIS,
  sanitizarDetalle,
} from './auditoria.core';

describe('auditoria.core (encadenamiento SHA-256 y redacción)', () => {
  it('calcula hashes SHA-256 deterministas y detecta cualquier alteración', () => {
    const base = {
      hashPrevio: HASH_GENESIS,
      fechaIso: '2026-12-01T15:00:00.000Z',
      actorId: 1,
      actorUsername: 'administrador',
      accion: 'POST /empresas',
      metodoHttp: 'POST',
      ruta: '/empresas',
      codigoHttp: 201,
      detalle: { nombre: 'Empresa Demo', ruc: '20123456789' },
    };

    const h1 = calcularHashEvento(base);
    const h2 = calcularHashEvento({
      ...base,
      detalle: { ruc: '20123456789', nombre: 'Empresa Demo' },
    });
    const hAlterado = calcularHashEvento({ ...base, codigoHttp: 200 });

    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(hAlterado);
  });

  it('redacta campos sensibles como contraseñas, tokens y códigos MFA', () => {
    const limpio = sanitizarDetalle({
      username: 'admin',
      password: 'SuperSecretPassword!123',
      mfaToken: 'eyJhbGciOi...',
      codigo: '123456',
      rolId: 1,
    });

    expect(limpio).toEqual({
      username: 'admin',
      password: '[REDACTADO]',
      mfaToken: '[REDACTADO]',
      codigo: '[REDACTADO]',
      rolId: 1,
    });
  });
});
