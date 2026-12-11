import { describe, expect, it } from 'vitest';
import { COMMISSION_REPORT_SQL } from '../infra/reptecRepository.js';
import { fakeReptecRepo, reportRow } from '../test/fakes.js';
import {
  commissionReportFileName, commissionReportSheet, getCommissionReport, localDateTime, parseReportFilters, REPORT_COLUMNS, REPORT_ROW_LIMIT,
} from './commissionReport.js';

describe('commissionReport', () => {
  it('período em hora de Brasília vira limites em UTC', () => {
    const f = parseReportFilters({ from: '2026-12-01', to: '2026-12-11', representative: ' rep ', client: undefined });
    expect(f.fromUtc.toISOString()).toBe('2026-12-01T03:00:00.000Z');
    expect(f.toUtcExclusive.toISOString()).toBe('2026-12-12T03:00:00.000Z');
    expect(f).toMatchObject({ from: '2026-12-01', to: '2026-12-11', representative: 'rep', client: '' });
  });

  it('valida datas, ordem, período máximo e tamanho dos filtros', () => {
    const bad = [
      [{ from: '', to: '2026-12-11' }, 'Informe a data inicial no formato AAAA-MM-DD.'],
      [{ from: '2026-02-30', to: '2026-12-11' }, 'Informe a data inicial no formato AAAA-MM-DD.'],
      [{ from: '2026-12-01', to: '11/12/2026' }, 'Informe a data final no formato AAAA-MM-DD.'],
      [{ from: '2026-12-11', to: '2026-12-01' }, 'A data inicial deve ser igual ou anterior à data final.'],
      [{ from: '2025-01-01', to: '2026-12-11' }, 'O período pode ter no máximo 366 dias.'],
      [{ from: '2026-12-01', to: '2026-12-11', client: 'x'.repeat(101) }, 'O filtro de cliente deve ter no máximo 100 caracteres.'],
      [{ from: ['2026-12-01'], to: '2026-12-11' }, 'Informe a data inicial no formato AAAA-MM-DD.'],
    ] as const;
    for (const [raw, message] of bad) {
      expect(() => parseReportFilters(raw)).toThrow(message);
    }
    expect(parseReportFilters({ from: '2026-12-11', to: '2026-12-11' }).from).toBe('2026-12-11');
    expect(parseReportFilters({ from: '2025-12-12', to: '2026-12-12' }).to).toBe('2026-12-12');
  });

  it('mapeia as linhas e respeita o período', async () => {
    const reptec = fakeReptecRepo({}, [
      reportRow(),
      reportRow({ order_number: '1', created_at: new Date('2026-12-01T02:59:59Z') }), // 30/11 23:59 em Brasília
    ]);
    const report = await getCommissionReport({ reptec }, { from: '2026-12-01', to: '2026-12-11' });
    expect(report.limited).toBe(false);
    expect(report.rows).toEqual([{
      order_number: '347455', item_sequence: '1', order_date: '2026-12-08', customer_code: '55', customer_name: 'Cliente Demo Ltda',
      representative_code: 'R1', representative_name: 'Representante Demo', material_code: '0012345', specification: 'AZUL',
      material_description: 'Material Demo', quantity: 2, item_total: 150.5, authorized_percentage: 2.5, responsible_name: 'Ana',
      authorized_at: '2026-12-10T15:30:00.000Z',
    }]);
    expect(reptec.reportCalls[0].take).toBe(REPORT_ROW_LIMIT + 1);
  });

  it('SQL do relatório só traz comissão maior que 0% e exclui CT', () => {
    expect(COMMISSION_REPORT_SQL).toContain('authorized_percentage > 0');
    expect(COMMISSION_REPORT_SQL).toContain("LTRIM(order_number) NOT LIKE N'CT%'");
  });

  it('acima do limite devolve só o limite e avisa', async () => {
    const rows = Array.from({ length: REPORT_ROW_LIMIT + 1 }, (_, i) => reportRow({ item_sequence: String(i) }));
    const report = await getCommissionReport({ reptec: fakeReptecRepo({}, rows) }, { from: '2026-12-01', to: '2026-12-11' });
    expect(report.limited).toBe(true);
    expect(report.rows).toHaveLength(REPORT_ROW_LIMIT);
  });

  it('planilha: uma linha por item, data/hora em Brasília e nome do arquivo', async () => {
    const report = await getCommissionReport({ reptec: fakeReptecRepo({}, [reportRow({ specification: null })]) }, { from: '2026-12-01', to: '2026-12-11' });
    const sheet = commissionReportSheet(report);
    expect(sheet.columns).toBe(REPORT_COLUMNS);
    expect(sheet.rows).toEqual([[
      '347455', '1', '2026-12-08', '55', 'Cliente Demo Ltda', 'R1', 'Representante Demo', '0012345', null, 'Material Demo',
      2, 150.5, 2.5, 'Ana', '2026-12-10 12:30',
    ]]);
    expect(sheet.rows[0]).toHaveLength(REPORT_COLUMNS.length);
    expect(localDateTime('2026-12-11T02:59:00.000Z')).toBe('2026-12-10 23:59');
    expect(commissionReportFileName(report)).toBe('comissoes_2026-12-01_a_2026-12-11.xlsx');
  });
});
