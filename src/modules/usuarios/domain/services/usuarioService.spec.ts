import { UsuarioService } from './usuarioService';

describe('UsuarioService', () => {
  const service = new UsuarioService();

  describe('normalizarUsername', () => {
    it('elimina espacios extremos y convierte a minúsculas', () => {
      expect(service.normalizarUsername('  Admin.Sulotec  ')).toBe(
        'admin.sulotec',
      );
    });
  });

  describe('validarPassword (política unificada 12–72 caracteres)', () => {
    it('acepta contraseñas válidas de 12 a 72 caracteres con mayúscula, minúscula, número y símbolo', () => {
      expect(service.validarPassword('ClaveSegura!2026')).toBe(true);
      expect(service.validarPassword('Aa1!56789012')).toBe(true);
    });

    it('rechaza contraseñas menores a 12 caracteres (cierre de brecha B-06)', () => {
      expect(service.validarPassword('Aa1!5678901')).toBe(false);
      expect(service.validarPassword('Aa1!56')).toBe(false);
    });

    it('rechaza contraseñas mayores a 72 caracteres', () => {
      expect(service.validarPassword('Aa1!' + 'x'.repeat(69))).toBe(false);
    });

    it('rechaza contraseñas sin alguna clase de carácter requerida', () => {
      expect(service.validarPassword('solominusculas1!')).toBe(false);
      expect(service.validarPassword('SOLOMAYUSCULAS1!')).toBe(false);
      expect(service.validarPassword('SinNumerosAqui!!')).toBe(false);
      expect(service.validarPassword('SinSimbolos12345')).toBe(false);
    });
  });

  describe('validarRol y requiereEmpresa', () => {
    it('acepta únicamente roles 1 (ADMIN) y 2 (CLIENT)', () => {
      expect(service.validarRol(1)).toBe(true);
      expect(service.validarRol(2)).toBe(true);
      expect(service.validarRol(0)).toBe(false);
      expect(service.validarRol(3)).toBe(false);
    });

    it('exige empresa únicamente para rol CLIENT (2)', () => {
      expect(service.requiereEmpresa(1)).toBe(false);
      expect(service.requiereEmpresa(2)).toBe(true);
    });
  });

  describe('validarEstado', () => {
    it('acepta ACTIVO e INACTIVO sin distinguir mayúsculas', () => {
      expect(service.validarEstado('ACTIVO')).toBe(true);
      expect(service.validarEstado('inactivo')).toBe(true);
      expect(service.validarEstado('BLOQUEADO')).toBe(false);
    });
  });
});
