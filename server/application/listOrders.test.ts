import { describe, expect, it } from 'vitest';
import type { OrderFilters } from '../domain/types.js';
import type { CigamRepository } from './ports.js';
import { listOrders } from './listOrders.js';

function cigamSpy() {
  const calls: OrderFilters[] = [];
  const cigam = {
    async listOrders(filters: OrderFilters) {
      calls.push(filters);
      return { orders: [], allDates: filters.number !== '', limited: false, weekStart: '2026-01-05', today: '2026-01-07', from: '2026-01-05', to: '2026-01-07' };
    },
  } as unknown as CigamRepository;
  return { cigam, calls };
}

describe('listOrders', () => {
  it('sem restrição: aplica representante, cliente e período', async () => {
    const { cigam, calls } = cigamSpy();
    await listOrders({ cigam }, { representative: ' joao ', client: 'acme', from: '2026-11-01', to: '2026-11-30' });
    expect(calls[0]).toEqual({ number: '', representative: 'joao', client: 'acme', period: { from: '2026-11-01', to: '2026-11-30' } });
  });

  it('numberOnly (Autorizador): sem número recusa e não consulta o Cigam', async () => {
    const { cigam, calls } = cigamSpy();
    for (const raw of [{}, { number: '   ' }, { from: '2026-11-01', to: '2026-11-30' }, { representative: 'joao' }]) {
      await expect(listOrders({ cigam }, raw, { numberOnly: true })).rejects.toMatchObject({ message: 'Informe o número do pedido.' });
    }
    expect(calls).toHaveLength(0);
  });

  it('numberOnly (Autorizador): com número, busca exata e ignora representante, cliente e período', async () => {
    const { cigam, calls } = cigamSpy();
    await listOrders({ cigam }, { number: '3474', representative: 'joao', client: 'acme', from: 'x', to: 'y' }, { numberOnly: true });
    expect(calls[0]).toEqual({ number: '3474', representative: '', client: '', exactNumber: true });
  });

  it('numberOnly: número acima do limite continua recusado', async () => {
    const { cigam } = cigamSpy();
    await expect(listOrders({ cigam }, { number: '1'.repeat(21) }, { numberOnly: true })).rejects.toMatchObject({ code: 'VALIDATION' });
  });
});
