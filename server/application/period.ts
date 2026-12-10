import { AppError } from './errors.js';

/** Maior período aceito nas consultas por data, em dias (inclusive). */
export const MAX_PERIOD_DAYS = 366;
const DAY_MS = 86_400_000;
const MIN_YEAR = 2000;
const MAX_YEAR = 2100;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Data AAAA-MM-DD válida (rejeita 2026-02-30); `label`: "inicial" ou "final". */
export function parseIsoDate(raw: unknown, label: string): string {
  const value = typeof raw === 'string' ? raw.trim() : '';
  const date = new Date(`${value}T00:00:00Z`);
  if (!ISO_DATE.test(value) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new AppError('VALIDATION', `Informe a data ${label} no formato AAAA-MM-DD.`);
  }
  const year = date.getUTCFullYear();
  if (year < MIN_YEAR || year > MAX_YEAR) {
    throw new AppError('VALIDATION', `A data ${label} deve estar entre ${MIN_YEAR} e ${MAX_YEAR}.`);
  }
  return value;
}

/** Período [from, to] validado: from ≤ to e no máximo MAX_PERIOD_DAYS dias. */
export function parsePeriod(rawFrom: unknown, rawTo: unknown): { from: string; to: string } {
  const from = parseIsoDate(rawFrom, 'inicial');
  const to = parseIsoDate(rawTo, 'final');
  const days = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS + 1;
  if (days < 1) throw new AppError('VALIDATION', 'A data inicial deve ser igual ou anterior à data final.');
  if (days > MAX_PERIOD_DAYS) throw new AppError('VALIDATION', `O período pode ter no máximo ${MAX_PERIOD_DAYS} dias.`);
  return { from, to };
}
