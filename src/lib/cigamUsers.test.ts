import { describe, expect, it } from 'vitest';
import type { CigamUserOption } from './api';
import { disabledReason, isNameTruncated, nextEnabledIndex, searchTerm } from './cigamUsers';

function option(overrides: Partial<CigamUserOption> = {}): CigamUserOption {
  return { code: '001', login: 'JSILVA', name: 'José', registered: false, validLogin: true, ...overrides };
}

describe('isNameTruncated', () => {
  it('29 caracteres não é cortado, 30 sim', () => {
    expect(isNameTruncated('a'.repeat(29))).toBe(false);
    expect(isNameTruncated('a'.repeat(30))).toBe(true);
    expect(isNameTruncated(' ' + 'a'.repeat(29) + ' ')).toBe(false);
  });
});

describe('searchTerm', () => {
  it('exige 2 letras após trim e limita a 60', () => {
    expect(searchTerm(' a ')).toBeNull();
    expect(searchTerm(' ab ')).toBe('ab');
    expect(searchTerm('x'.repeat(80))).toHaveLength(60);
  });
});

describe('disabledReason', () => {
  it('selecionável', () => expect(disabledReason(option())).toBeNull());
  it('já cadastrado', () => expect(disabledReason(option({ registered: true }))).toMatch(/Já cadastrado/));
  it('login fora do padrão', () => expect(disabledReason(option({ validLogin: false }))).toMatch(/fora do padrão/));
  it('cadastrado tem prioridade sobre login inválido', () =>
    expect(disabledReason(option({ registered: true, validLogin: false }))).toMatch(/Já cadastrado/));
});

describe('nextEnabledIndex', () => {
  const list = [option({ registered: true }), option(), option({ validLogin: false }), option()];
  it('pula desabilitados e dá a volta', () => {
    expect(nextEnabledIndex(list, -1, 1)).toBe(1);
    expect(nextEnabledIndex(list, 1, 1)).toBe(3);
    expect(nextEnabledIndex(list, 3, 1)).toBe(1);
    expect(nextEnabledIndex(list, 1, -1)).toBe(3);
  });
  it('sem selecionáveis', () => {
    expect(nextEnabledIndex([option({ registered: true })], -1, 1)).toBe(-1);
    expect(nextEnabledIndex([], -1, 1)).toBe(-1);
  });
});
