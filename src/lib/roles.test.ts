import { describe, expect, it } from 'vitest';
import { canAuthorize, canManageUsers, canSearchOrders, roleLabel } from './roles';

describe('perfis', () => {
  it('rótulos', () => {
    expect(roleLabel('administrador')).toBe('Administrador');
    expect(roleLabel('autorizador')).toBe('Autorizador');
    expect(roleLabel('consulta')).toBe('Consulta');
  });
  it('quem informa comissão', () => {
    expect(canAuthorize('administrador')).toBe(true);
    expect(canAuthorize('autorizador')).toBe(true);
    expect(canAuthorize('consulta')).toBe(false);
  });
  it('quem gerencia usuários', () => {
    expect(canManageUsers('administrador')).toBe(true);
    expect(canManageUsers('autorizador')).toBe(false);
    expect(canSearchOrders('consulta')).toBe(false);
    expect(canSearchOrders('autorizador')).toBe(true);
    expect(canSearchOrders('administrador')).toBe(true);
    expect(canManageUsers('consulta')).toBe(false);
  });
});
