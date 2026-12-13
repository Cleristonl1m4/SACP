import { describe, expect, it } from 'vitest';
import { defaultReportFilters, formatReportDateTime, periodError, summarizeReport } from './report';
import type { CommissionReportRow } from './api';

describe('report', () => {
  it('período padrão: dia 1º do mês até hoje, na hora de Brasília', () => {
    expect(defaultReportFilters(new Date('2026-12-11T15:00:00Z'))).toEqual({ from: '2026-12-01', to: '2026-12-11', representative: '', client: '' });
    // 01/01 01:00 UTC ainda é 31/12 em Brasília.
    expect(defaultReportFilters(new Date('2027-01-01T01:00:00Z'))).toMatchObject({ from: '2026-12-01', to: '2026-12-31' });
  });

  it('data e hora do lançamento em Brasília', () => {
    expect(formatReportDateTime('2026-12-10T15:30:00.000Z')).toBe('10/12/2026, 12:30');
    expect(formatReportDateTime('x')).toBe('—');
  });

  it('valida o período antes de consultar', () => {
    expect(periodError({ from: '', to: '2026-12-11' })).toBe('Informe a data inicial e a data final.');
    expect(periodError({ from: '2026-12-12', to: '2026-12-11' })).toBe('A data inicial deve ser igual ou anterior à data final.');
    expect(periodError({ from: '2026-12-11', to: '2026-12-11' })).toBeNull();
    expect(periodError({ from: '2025-12-12', to: '2026-12-12' })).toBeNull();
    expect(periodError({ from: '2025-12-11', to: '2026-12-12' })).toBe('O período pode ter no máximo 366 dias.');
  });

  it('resume itens e pedidos distintos', () => {
    const row = (order_number: string) => ({ order_number }) as CommissionReportRow;
    expect(summarizeReport([row('1'), row('1'), row('2')])).toEqual({ items: 3, orders: 2 });
    expect(summarizeReport([])).toEqual({ items: 0, orders: 0 });
  });
});
