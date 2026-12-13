import type { CommissionReportRow, ReportFilters } from '@/lib/api';

/** Fuso das datas do relatório (o mesmo do servidor e da planilha). */
export const REPORT_TIME_ZONE = 'America/Sao_Paulo';
export const REPORT_MAX_DAYS = 366;

const BRASILIA_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: REPORT_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
});

/** Período padrão do relatório: do dia 1º do mês até hoje, na hora de Brasília. */
export function defaultReportFilters(now = new Date()): ReportFilters {
  const today = BRASILIA_DATE.format(now); // AAAA-MM-DD
  return { from: `${today.slice(0, 8)}01`, to: today, representative: '', client: '' };
}

/** Data e hora na hora de Brasília (igual à planilha), ex.: 10/12/2026 12:30. */
export function formatReportDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('pt-BR', {
    timeZone: REPORT_TIME_ZONE, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

/** Erro de período a mostrar antes de consultar; a validação completa é do servidor. */
export function periodError(filters: Pick<ReportFilters, 'from' | 'to'>): string | null {
  if (!filters.from || !filters.to) return 'Informe a data inicial e a data final.';
  if (filters.from > filters.to) return 'A data inicial deve ser igual ou anterior à data final.';
  const days = (Date.parse(`${filters.to}T00:00:00Z`) - Date.parse(`${filters.from}T00:00:00Z`)) / 86_400_000 + 1;
  if (days > REPORT_MAX_DAYS) return `O período pode ter no máximo ${REPORT_MAX_DAYS} dias.`;
  return null;
}

export function summarizeReport(rows: readonly CommissionReportRow[]): { items: number; orders: number } {
  return { items: rows.length, orders: new Set(rows.map((row) => row.order_number)).size };
}

/** Salva o arquivo recebido no aparelho (download pelo navegador). */
export function saveFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
