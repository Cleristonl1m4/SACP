import { isValidOrderNumber } from '../domain/validation.js';
import { AppError } from './errors.js';
import type { CigamRepository, ReptecRepository } from './ports.js';

export async function getOrderItems(
  deps: { cigam: CigamRepository; reptec: ReptecRepository },
  orderNumber: string,
) {
  if (!isValidOrderNumber(orderNumber)) {
    throw new AppError('VALIDATION', 'Número do pedido inválido.');
  }
  const rows = await deps.cigam.listEligibleItems(orderNumber);
  if (!rows.length) return [];
  const items = rows.map((item) => ({
    ...item,
    id: `${String(item.order_id)}:${String(item.line_number)}`,
    status: 'ativo' as const,
  }));
  const authorizations = await deps.reptec.listAuthorizations(orderNumber);
  return items.map((item) => ({
    ...item,
    authorizations: authorizations
      .filter((entry) => entry.item_sequence === item.line_number)
      .map((entry) => ({ ...entry, order_item_id: item.id })),
  }));
}
