import { FILTER_LIMITS } from '../domain/validation.js';
import type { OrderFilters, OrdersOverview } from '../domain/types.js';
import { AppError } from './errors.js';
import { parsePeriod } from './period.js';
import type { CigamRepository } from './ports.js';

const FILTER_LABELS = { number: 'número', representative: 'representante', client: 'cliente' } as const;

export const ORDER_NUMBER_REQUIRED_MESSAGE = 'Informe o número do pedido.';

/**
 * Lista pedidos. Com `numberOnly` (perfil Autorizador), só vale a busca pelo número
 * completo do pedido: sem número a lista (semana atual ou período) é recusada, e
 * representante, cliente e período são ignorados.
 */
export async function listOrders(
  deps: { cigam: CigamRepository },
  rawFilters: Partial<Record<Exclude<keyof OrderFilters, 'period'> | 'from' | 'to', unknown>>,
  options: { numberOnly?: boolean } = {},
): Promise<OrdersOverview> {
  const filters: OrderFilters = { number: '', representative: '', client: '' };
  const keys = options.numberOnly ? (['number'] as const) : (['number', 'representative', 'client'] as const);
  for (const key of keys) {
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
  if (options.numberOnly) {
    if (!filters.number) throw new AppError('VALIDATION', ORDER_NUMBER_REQUIRED_MESSAGE);
    // Número completo (igualdade): um trecho como "3" listaria os pedidos recentes.
    return deps.cigam.listOrders({ ...filters, exactNumber: true });
  }
  const hasFrom = typeof rawFilters.from === 'string' && rawFilters.from.trim() !== '';
  const hasTo = typeof rawFilters.to === 'string' && rawFilters.to.trim() !== '';
  // Com número, a busca vale para qualquer data: o período é ignorado (nem validado).
  if (!filters.number && (hasFrom || hasTo)) filters.period = parsePeriod(rawFilters.from, rawFilters.to);
  return deps.cigam.listOrders(filters);
}
