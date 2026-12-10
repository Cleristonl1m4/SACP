import { FILTER_LIMITS } from '../domain/validation.js';
import type { OrderFilters, OrdersOverview } from '../domain/types.js';
import { AppError } from './errors.js';
import { parsePeriod } from './period.js';
import type { CigamRepository } from './ports.js';

const FILTER_LABELS = { number: 'número', representative: 'representante', client: 'cliente' } as const;

export async function listOrders(
  deps: { cigam: CigamRepository },
  rawFilters: Partial<Record<Exclude<keyof OrderFilters, 'period'> | 'from' | 'to', unknown>>,
): Promise<OrdersOverview> {
  const filters: OrderFilters = { number: '', representative: '', client: '' };
  for (const key of ['number', 'representative', 'client'] as const) {
    const raw = rawFilters[key];
    const value = typeof raw === 'string' ? raw.trim() : '';
    if (value.length > FILTER_LIMITS[key]) {
      throw new AppError(
        'VALIDATION',
        `O filtro de ${FILTER_LABELS[key]} deve ter no máximo ${FILTER_LIMITS[key]} caracteres.`,
      );
    }
    filters[key] = value;
  }
  const hasFrom = typeof rawFilters.from === 'string' && rawFilters.from.trim() !== '';
  const hasTo = typeof rawFilters.to === 'string' && rawFilters.to.trim() !== '';
  // Com número, a busca vale para qualquer data: o período é ignorado (nem validado).
  if (!filters.number && (hasFrom || hasTo)) filters.period = parsePeriod(rawFilters.from, rawFilters.to);
  return deps.cigam.listOrders(filters);
}
