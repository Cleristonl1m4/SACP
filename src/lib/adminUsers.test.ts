import { describe, expect, it } from 'vitest';
import type { AdminProfile, AdminUser } from './api';
import {
  canEditUser,
  classifyEdit,
  filterUsers,
  grantableProfiles,
  isProfileReduction,
  maxGrantableLevel,
  sortUsers,
  normalizeLogin,
  validateFullName,
  validateLogin,
} from './adminUsers';

function user(overrides: Partial<AdminUser> = {}): AdminUser {
  return {
    login: 'JSILVA',
    name: 'José da Silva',
    personId: 1,
    profile: 'Autorizador',
    level: 2,
    active: true,
    personActive: true,
    granted: true,
    note: null,
    createdBy: 'ADMIN',
    createdAt: '2026-01-01T00:00:00Z',
    updatedBy: null,
    updatedAt: null,
    isSelf: false,
    ...overrides,
  };
}

const profiles: AdminProfile[] = [
  { name: 'Consulta', level: 1, description: null, grantable: true },
  { name: 'Autorizador', level: 2, description: null, grantable: true },
  { name: 'Administrador', level: 3, description: null, grantable: false },
];

describe('filterUsers', () => {
  const list = [user(), user({ login: 'MARIA.S', name: 'Maria Souza' })];
  it('sem texto devolve todos', () => {
    expect(filterUsers(list, '  ')).toHaveLength(2);
  });
  it('ignora acento e maiúsculas, em nome e login', () => {
    expect(filterUsers(list, 'jose').map((u) => u.login)).toEqual(['JSILVA']);
    expect(filterUsers(list, 'maria.s').map((u) => u.login)).toEqual(['MARIA.S']);
  });
  it('sem resultado', () => {
    expect(filterUsers(list, 'zzz')).toEqual([]);
  });
});

describe('sortUsers', () => {
  const ana = user({ login: 'ANA', name: 'Ána Souza', level: 1 });
  const bia = user({ login: 'BIA', name: 'Bia Lima', level: 3, active: false });
  const caio = user({ login: 'CAIO', name: 'caio Prado', level: 3 });
  const list = [caio, bia, ana];
  const logins = (users: AdminUser[]) => users.map((u) => u.login);

  it('ordena por nome sem diferenciar acento nem caixa, nos dois sentidos', () => {
    expect(logins(sortUsers(list, 'name-asc'))).toEqual(['ANA', 'BIA', 'CAIO']);
    expect(logins(sortUsers(list, 'name-desc'))).toEqual(['CAIO', 'BIA', 'ANA']);
  });

  it('ordena por perfil (maior nível) e por status, com desempate pelo nome', () => {
    expect(logins(sortUsers(list, 'profile'))).toEqual(['BIA', 'CAIO', 'ANA']);
    expect(logins(sortUsers(list, 'status'))).toEqual(['ANA', 'CAIO', 'BIA']);
    expect(logins(sortUsers([user({ login: 'P', name: 'Pedro', personActive: false }), ana], 'status'))).toEqual(['ANA', 'P']);
  });

  it('não altera a lista original', () => {
    sortUsers(list, 'name-asc');
    expect(logins(list)).toEqual(['CAIO', 'BIA', 'ANA']);
  });
});

describe('login e nome', () => {
  it('normaliza login', () => expect(normalizeLogin('  jsilva ')).toBe('JSILVA'));
  it('valida login', () => {
    expect(validateLogin('')).not.toBeNull();
    expect(validateLogin('a b')).not.toBeNull();
    expect(validateLogin('j.silva-1_x')).toBeNull();
  });
  it('valida nome', () => {
    expect(validateFullName(' ab ')).not.toBeNull();
    expect(validateFullName('Ana Maria')).toBeNull();
    expect(validateFullName('a'.repeat(201))).not.toBeNull();
  });
});

describe('perfis e edição', () => {
  it('concedíveis e nível máximo', () => {
    expect(grantableProfiles(profiles).map((p) => p.name)).toEqual(['Consulta', 'Autorizador']);
    expect(maxGrantableLevel(profiles)).toBe(2);
  });
  it('não edita a si mesmo nem nível maior', () => {
    expect(canEditUser(user(), profiles)).toBe(true);
    expect(canEditUser(user({ isSelf: true }), profiles)).toBe(false);
    expect(canEditUser(user({ level: 3, profile: 'Administrador' }), profiles)).toBe(false);
  });
  it('detecta redução de perfil', () => {
    expect(isProfileReduction(user(), 'Consulta', profiles)).toBe(true);
    expect(isProfileReduction(user({ level: 1, profile: 'Consulta' }), 'Autorizador', profiles)).toBe(false);
  });
  it('classifica a alteração', () => {
    const current = user();
    expect(classifyEdit(current, { profile: 'Autorizador', active: true }, profiles)).toBe('none');
    expect(classifyEdit(current, { profile: 'Consulta', active: true }, profiles)).toBe('confirm');
    expect(classifyEdit(current, { profile: 'Autorizador', active: false }, profiles)).toBe('confirm');
    const inactive = user({ active: false, level: 1, profile: 'Consulta' });
    expect(classifyEdit(inactive, { profile: 'Autorizador', active: true }, profiles)).toBe('safe');
  });
});
