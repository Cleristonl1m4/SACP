import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, initials } from './format';

describe('formatDate', () => {
  it('formata YYYY-MM-DD', () => {
    expect(formatDate('2026-12-07')).toBe('07/12/2026');
  });

  it('usa só a parte da data de um ISO datetime', () => {
    expect(formatDate('2026-12-07T00:00:00.000Z')).toBe('07/12/2026');
  });

  it.each(['', 'abc', '2026-02-30', '2026-13-01'])('devolve traço para %j', (raw) => {
    expect(formatDate(raw)).toBe('—');
  });
});

describe('formatDateTime', () => {
  it('devolve traço para vazio ou inválido', () => {
    expect(formatDateTime('')).toBe('—');
    expect(formatDateTime('não é data')).toBe('—');
  });

  it('formata ISO válido', () => {
    expect(formatDateTime('2026-12-07T15:30:00')).toMatch(/^07\/12\/2026/);
  });
});

describe('initials', () => {
  it('usa a primeira e a última palavra', () => {
    expect(initials('Cleriston dos Santos Lima')).toBe('CL');
    expect(initials('  ana  ')).toBe('A');
    expect(initials('')).toBe('?');
  });
});
