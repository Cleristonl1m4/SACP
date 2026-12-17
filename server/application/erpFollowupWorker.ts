import {
  brasiliaParts,
  fitsChar,
  followupHistory,
  followupSubject,
  GEACOMP_LIMITS,
  parseItemSequence,
} from '../domain/followup.js';
import type { CigamFollowupWriter, FollowupQueue, GeacompRecord, Logger, PendingFollowup } from './ports.js';

/** Espera antes de cada nova tentativa (índice = tentativas já feitas - 1); depois, a última. */
export const RETRY_DELAYS_MS = [60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000, 6 * 60 * 60_000];
/** Tentativas antes de desistir (cerca de 4 dias com a espera máxima). */
export const MAX_ATTEMPTS = 20;
/**
 * Reserva de cada lote: outra instância só pega o item depois disso. Folga para o pior caso do
 * lote em série (BATCH_SIZE x tempo limite de conexão e de consulta do driver, 15 s cada).
 */
export const LEASE_MS = 5 * 60_000;
export const BATCH_SIZE = 5;

export interface FollowupWorkerDeps {
  queue: FollowupQueue;
  writer: CigamFollowupWriter;
  logger: Logger;
  now?: () => Date;
}

class InvalidFollowup extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

/** Monta o registro da GEACOMP; dado que não cabe no Cigam não vira tentativa (falha definitiva). */
export function buildGeacompRecord(pending: PendingFollowup): GeacompRecord {
  const { snapshot, link } = pending;
  const itemSequence = parseItemSequence(snapshot.itemSequence);
  if (itemSequence === null) throw new InvalidFollowup('INVALID_ITEM_SEQUENCE');
  if (!fitsChar(snapshot.customerCode, GEACOMP_LIMITS.customerCode)) throw new InvalidFollowup('INVALID_CUSTOMER_CODE');
  if (!fitsChar(snapshot.orderNumber, GEACOMP_LIMITS.orderNumber)) throw new InvalidFollowup('INVALID_ORDER_NUMBER');
  if (!fitsChar(snapshot.responsibleUserId, GEACOMP_LIMITS.userCode)) throw new InvalidFollowup('INVALID_USER_CODE');
  const subject = followupSubject(snapshot);
  const history = followupHistory(snapshot, link);
  if (subject.length > GEACOMP_LIMITS.subject || history.length > GEACOMP_LIMITS.history) {
    throw new InvalidFollowup('TEXT_TOO_LONG');
  }
  const { date, time } = brasiliaParts(snapshot.confirmedAt);
  return {
    customerCode: snapshot.customerCode.trim(),
    orderNumber: snapshot.orderNumber.trim(),
    itemSequence,
    userCode: snapshot.responsibleUserId.trim(),
    date,
    time,
    subject,
    history,
    link,
  };
}

/** Código curto do erro para a fila e o log (nunca a mensagem do driver, que pode ter host e porta). */
function errorCode(error: unknown): string {
  const e = error as { name?: unknown; code?: unknown; number?: unknown } | null;
  const parts = [e?.name, e?.code ?? e?.number].filter((part) => part !== undefined && part !== null);
  return (parts.length ? parts.map(String).join(':') : 'UNKNOWN').slice(0, 60);
}

export function nextAttemptAt(attempts: number, now: Date): Date {
  const delay = RETRY_DELAYS_MS[Math.min(Math.max(attempts, 1), RETRY_DELAYS_MS.length) - 1];
  return new Date(now.getTime() + delay);
}

async function processOne(
  deps: FollowupWorkerDeps,
  pending: PendingFollowup,
  now: () => Date,
): Promise<'sent' | 'retried' | 'failed'> {
  const fields = { eventId: pending.eventId, order: pending.snapshot.orderNumber, item: pending.snapshot.itemSequence, attempt: pending.attempts };
  let record: GeacompRecord;
  try {
    record = buildGeacompRecord(pending);
  } catch (error) {
    const code = error instanceof InvalidFollowup ? error.code : 'INVALID_DATA';
    // Dado que nunca caberá no Cigam: o link não será enviado, então sai da fila.
    await deps.queue.markFailed(pending.eventId, code, { clearLink: true });
    deps.logger.error('erp_followup.invalid', { ...fields, code });
    return 'failed';
  }
  try {
    const outcome = await deps.writer.write(record);
    await deps.queue.markSent(pending.eventId);
    deps.logger.info('erp_followup.sent', { ...fields, outcome });
    return 'sent';
  } catch (error) {
    const code = errorCode(error);
    if (pending.attempts >= MAX_ATTEMPTS) {
      await deps.queue.markFailed(pending.eventId, code);
      deps.logger.error('erp_followup.gave_up', { ...fields, code });
      return 'failed';
    }
    await deps.queue.markRetry(pending.eventId, nextAttemptAt(pending.attempts, now()), code);
    deps.logger.warn('erp_followup.retry', { ...fields, code });
    return 'retried';
  }
}

/** Processa um lote da fila. Devolve quantos foram enviados, reagendados e descartados. */
export async function processFollowupBatch(deps: FollowupWorkerDeps): Promise<{ sent: number; retried: number; failed: number }> {
  const now = deps.now ?? (() => new Date());
  const result = { sent: 0, retried: 0, failed: 0 };
  const batch = await deps.queue.claimDue(BATCH_SIZE, LEASE_MS);
  for (const pending of batch) {
    try {
      result[await processOne(deps, pending, now)] += 1;
    } catch (error) {
      // Falha ao atualizar a fila no REPTEC: o item volta sozinho quando a reserva vencer
      // (e, se já estava gravado no Cigam, a verificação pelo link evita duplicar). Segue o lote.
      deps.logger.error('erp_followup.queue_update_failed', { eventId: pending.eventId, code: errorCode(error) });
    }
  }
  return result;
}

/** Roda o lote a cada `intervalMs`, sem sobrepor execuções. Devolve a função que para o ciclo. */
export function startFollowupWorker(deps: FollowupWorkerDeps, intervalMs: number): () => void {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await processFollowupBatch(deps);
    } catch (error) {
      // Falha ao ler/atualizar a fila no REPTEC: tenta de novo no próximo ciclo.
      deps.logger.error('erp_followup.batch_failed', { code: errorCode(error) });
    } finally {
      running = false;
    }
  };
  const timer = setInterval(() => void tick(), intervalMs);
  timer.unref?.();
  void tick();
  return () => clearInterval(timer);
}
