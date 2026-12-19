import { describe, expect, it } from 'vitest';
import type { AuthorizationSnapshot } from '../domain/followup.js';
import { silentLogger } from '../test/fakes.js';
import { buildGeacompRecord, MAX_ATTEMPTS, nextAttemptAt, processFollowupBatch } from './erpFollowupWorker.js';
import type { CigamFollowupWriter, FollowupQueue, GeacompRecord, PendingFollowup } from './ports.js';

const snapshot: AuthorizationSnapshot = {
  orderNumber: '332497',
  itemSequence: '2',
  orderDate: new Date('2026-12-10'),
  customerCode: '000024',
  customerName: 'Cliente',
  representativeCode: 'R1',
  representativeName: 'Rep',
  materialCode: '000123',
  specification: null,
  materialDescription: 'Material',
  quantity: 1,
  itemTotal: 10,
  percent: 2.5,
  previousPercent: null,
  responsibleUserId: 'E92',
  responsibleName: 'Ana',
  confirmedAt: new Date('2026-12-14T15:18:12Z'),
};
const LINK = 'https://sacp.example/comissao/#token';
const pending = (overrides: Partial<PendingFollowup> = {}, snap: Partial<AuthorizationSnapshot> = {}): PendingFollowup => ({
  eventId: 'e1', attempts: 1, link: LINK, snapshot: { ...snapshot, ...snap }, ...overrides,
});

function fakeQueue(items: PendingFollowup[]) {
  const calls: string[] = [];
  const queue: FollowupQueue & { calls: string[] } = {
    calls,
    async claimDue() { return items; },
    async markSent(id) { calls.push(`sent:${id}`); },
    async markRetry(id, at, code) { calls.push(`retry:${id}:${at.toISOString()}:${code}`); },
    async markFailed(id, code, options) { calls.push(`failed:${id}:${code}${options?.clearLink ? ':clear' : ''}`); },
  };
  return queue;
}

function fakeWriter(outcome: 'inserted' | 'already_exists' | Error): CigamFollowupWriter & { records: GeacompRecord[] } {
  const writer = {
    records: [] as GeacompRecord[],
    async write(record: GeacompRecord) {
      writer.records.push(record);
      if (outcome instanceof Error) throw outcome;
      return outcome;
    },
  };
  return writer;
}

const now = () => new Date('2026-12-14T16:00:00Z');

describe('envio do acompanhamento ao Cigam', () => {
  it('monta o registro da GEACOMP com os campos do pedido', () => {
    expect(buildGeacompRecord(pending())).toEqual({
      customerCode: '000024',
      orderNumber: '332497',
      itemSequence: 2,
      userCode: 'E92',
      date: '2026-12-14',
      time: '121812',
      subject: 'SACP - Comissão 2,50% autorizada',
      history: expect.stringContaining(`Detalhes: ${LINK}`),
      link: LINK,
    });
  });

  it('gravado (ou já existente no Cigam) -> marca como enviado', async () => {
    for (const outcome of ['inserted', 'already_exists'] as const) {
      const queue = fakeQueue([pending()]);
      const result = await processFollowupBatch({ queue, writer: fakeWriter(outcome), logger: silentLogger, now });
      expect(result).toEqual({ sent: 1, retried: 0, failed: 0 });
      expect(queue.calls).toEqual(['sent:e1']);
    }
  });

  it('falha no Cigam -> nova tentativa com espera crescente e só o código do erro', async () => {
    const queue = fakeQueue([pending({ attempts: 2 })]);
    const error = Object.assign(new Error('Login failed for user x on host-interno:1433'), { name: 'ConnectionError', code: 'ELOGIN' });
    const result = await processFollowupBatch({ queue, writer: fakeWriter(error), logger: silentLogger, now });
    expect(result).toEqual({ sent: 0, retried: 1, failed: 0 });
    expect(queue.calls).toEqual(['retry:e1:2026-12-14T16:05:00.000Z:ConnectionError:ELOGIN']);
    expect(queue.calls[0]).not.toContain('host-interno');
  });

  it('desiste depois do máximo de tentativas', async () => {
    const queue = fakeQueue([pending({ attempts: MAX_ATTEMPTS })]);
    await processFollowupBatch({ queue, writer: fakeWriter(new Error('x')), logger: silentLogger, now });
    expect(queue.calls).toEqual(['failed:e1:Error']);
  });

  it('dado que não cabe no Cigam -> falha definitiva, sem tentar gravar', async () => {
    const cases: [Partial<AuthorizationSnapshot>, string][] = [
      [{ responsibleUserId: 'ABCD' }, 'INVALID_USER_CODE'],
      [{ customerCode: '1234567' }, 'INVALID_CUSTOMER_CODE'],
      [{ itemSequence: '2.5' }, 'INVALID_ITEM_SEQUENCE'],
      [{ orderNumber: '1234567890123' }, 'INVALID_ORDER_NUMBER'],
    ];
    for (const [snap, code] of cases) {
      const queue = fakeQueue([pending({}, snap)]);
      const writer = fakeWriter('inserted');
      await processFollowupBatch({ queue, writer, logger: silentLogger, now });
      expect(queue.calls).toEqual([`failed:e1:${code}:clear`]);
      expect(writer.records).toHaveLength(0);
    }
  });

  it('falha ao atualizar a fila não interrompe o lote', async () => {
    const queue = fakeQueue([pending({ eventId: 'e1' }), pending({ eventId: 'e2' })]);
    queue.markSent = async (id) => { if (id === 'e1') throw new Error('REPTEC fora'); queue.calls.push(`sent:${id}`); };
    queue.markRetry = async () => { throw new Error('REPTEC fora'); };
    const result = await processFollowupBatch({ queue, writer: fakeWriter('inserted'), logger: silentLogger, now });
    expect(queue.calls).toEqual(['sent:e2']);
    expect(result).toEqual({ sent: 1, retried: 0, failed: 0 });
  });

  it('espera entre tentativas: 1 min, 5 min, 15 min, 1 h e depois 6 h', () => {
    const base = new Date('2026-12-14T00:00:00Z');
    const minutes = [1, 2, 3, 4, 5, 9].map((attempt) => (nextAttemptAt(attempt, base).getTime() - base.getTime()) / 60_000);
    expect(minutes).toEqual([1, 5, 15, 60, 360, 360]);
  });
});
