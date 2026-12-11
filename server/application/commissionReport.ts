import { FILTER_LIMITS } from '../domain/validation.js';
import { AppError } from './errors.js';
import { parsePeriod } from './period.js';
import type { CommissionReportFilters, CommissionReportRow, ReptecRepository } from './ports.js';
import type { Spreadsheet, SpreadsheetColumn } from './spreadsheet.js';

/** Máximo de linhas (itens) por relatório; acima disso o usuário precisa reduzir o período. */
export const REPORT_ROW_LIMIT = 5000;
export const REPORT_TOO_LARGE_MESSAGE = `O relatório passou de ${REPORT_ROW_LIMIT.toLocaleString('pt-BR')} itens. Reduza o período ou use os filtros para exportar.`;
/**
 * Fuso das datas do relatório. As autorizações são gravadas em UTC; o período informado e as datas
 * exportadas usam a hora de Brasília (sem horário de verão desde 2019, offset fixo).
 */
export const REPORT_TIME_ZONE = 'America/Sao_Paulo';
const REPORT_UTC_OFFSET = '-03:00';

export interface CommissionReport {
  rows: CommissionReportItem[];
  /** true quando o período tem mais linhas que o limite (só as primeiras vieram). */
  limited: boolean;
  from: string;
  to: string;
}

export interface CommissionReportItem {
  order_number: string;
  item_sequence: string;
  order_date: string;
  customer_code: string;
  customer_name: string;
  representative_code: string;
  representative_name: string;
  material_code: string;
  specification: string | null;
  material_description: string;
  quantity: number;
  item_total: number;
  authorized_percentage: number;
  responsible_name: string;
  /** ISO em UTC. */
  authorized_at: string;
}

function parseText(raw: unknown, label: string, max: number): string {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (value.length > max) throw new AppError('VALIDATION', `O filtro de ${label} deve ter no máximo ${max} caracteres.`);
  return value;
}

const DAY_MS = 86_400_000;

export function parseReportFilters(raw: Partial<Record<'from' | 'to' | 'representative' | 'client', unknown>>): CommissionReportFilters {
  const { from, to } = parsePeriod(raw.from, raw.to);
  return {
    from,
    to,
    // Início do dia inicial e início do dia seguinte ao final, na hora de Brasília, convertidos para UTC.
    fromUtc: new Date(`${from}T00:00:00${REPORT_UTC_OFFSET}`),
    toUtcExclusive: new Date(Date.parse(`${to}T00:00:00${REPORT_UTC_OFFSET}`) + DAY_MS),
    representative: parseText(raw.representative, 'representante', FILTER_LIMITS.representative),
    client: parseText(raw.client, 'cliente', FILTER_LIMITS.client),
  };
}

function isoDate(value: Date | string): string {
  return value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
}

function toItem(row: CommissionReportRow): CommissionReportItem {
  return {
    order_number: row.order_number,
    item_sequence: row.item_sequence,
    order_date: isoDate(row.order_date),
    customer_code: row.customer_code,
    customer_name: row.customer_name,
    representative_code: row.representative_code,
    representative_name: row.representative_name,
    material_code: row.material_code,
    specification: row.specification?.trim() || null,
    material_description: row.material_description,
    quantity: Number(row.quantity),
    item_total: Number(row.item_total),
    authorized_percentage: Number(row.authorized_percentage),
    responsible_name: row.responsible_name,
    authorized_at: new Date(row.created_at).toISOString(),
  };
}

/** Relatório de itens com comissão lançada no período (todos os perfis). */
export async function getCommissionReport(
  deps: { reptec: ReptecRepository },
  raw: Partial<Record<'from' | 'to' | 'representative' | 'client', unknown>>,
): Promise<CommissionReport> {
  const filters = parseReportFilters(raw);
  const rows = await deps.reptec.listCommissionReport(filters, REPORT_ROW_LIMIT + 1);
  const limited = rows.length > REPORT_ROW_LIMIT;
  return {
    rows: (limited ? rows.slice(0, REPORT_ROW_LIMIT) : rows).map(toItem),
    limited,
    from: filters.from,
    to: filters.to,
  };
}

const LOCAL_DATE_TIME = new Intl.DateTimeFormat('sv-SE', {
  timeZone: REPORT_TIME_ZONE,
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

/** 'AAAA-MM-DD HH:mm' na hora de Brasília. */
export function localDateTime(iso: string): string {
  return LOCAL_DATE_TIME.format(new Date(iso)).replace(',', '');
}

export const REPORT_COLUMNS: readonly SpreadsheetColumn[] = [
  { header: 'Pedido', type: 'text', width: 12 },
  { header: 'Linha', type: 'text', width: 7 },
  { header: 'Data do pedido', type: 'date', width: 13 },
  { header: 'Cód. cliente', type: 'text', width: 11 },
  { header: 'Cliente', type: 'text', width: 40 },
  { header: 'Cód. representante', type: 'text', width: 11 },
  { header: 'Representante', type: 'text', width: 34 },
  { header: 'Código do material', type: 'text', width: 18 },
  { header: 'Especificador', type: 'text', width: 16 },
  { header: 'Descrição', type: 'text', width: 44 },
  { header: 'Quantidade', type: 'quantity', width: 11 },
  { header: 'Total do item (R$)', type: 'money', width: 16 },
  { header: 'Comissão (%)', type: 'percent', width: 12 },
  { header: 'Autorizado por', type: 'text', width: 30 },
  { header: 'Autorizado em', type: 'datetime', width: 17 },
];

export function commissionReportSheet(report: CommissionReport): Spreadsheet {
  return {
    name: 'Comissões',
    columns: REPORT_COLUMNS,
    rows: report.rows.map((row) => [
      row.order_number,
      row.item_sequence,
      row.order_date,
      row.customer_code,
      row.customer_name,
      row.representative_code,
      row.representative_name,
      row.material_code,
      row.specification,
      row.material_description,
      row.quantity,
      row.item_total,
      row.authorized_percentage,
      row.responsible_name,
      localDateTime(row.authorized_at),
    ]),
  };
}

export function commissionReportFileName(report: CommissionReport): string {
  return `comissoes_${report.from}_a_${report.to}.xlsx`;
}
