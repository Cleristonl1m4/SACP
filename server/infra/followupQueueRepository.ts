import sql from 'mssql';
import type { FollowupQueue, PendingFollowup } from '../application/ports.js';
import { EVENT_COLUMNS_SQL, toSnapshot } from './reptecRepository.js';

/**
 * Reserva o lote: UPDLOCK + READPAST faz duas instâncias pegarem itens diferentes; a reserva
 * (locked_until) vence sozinha se o processo cair no meio do envio.
 */
export const CLAIM_SQL = `DECLARE @claimed TABLE (event_id uniqueidentifier, attempts int, link nvarchar(400));
WITH due AS (
  SELECT TOP (@limit) event_id, attempts, locked_until, link, next_attempt_at
  FROM sacp.erp_followups WITH (UPDLOCK, READPAST, ROWLOCK)
  WHERE status = 'pending'
    AND next_attempt_at <= SYSUTCDATETIME()
    AND (locked_until IS NULL OR locked_until <= SYSUTCDATETIME())
  ORDER BY next_attempt_at
)
UPDATE due SET attempts = attempts + 1, locked_until = DATEADD(millisecond, @leaseMs, SYSUTCDATETIME())
OUTPUT inserted.event_id, inserted.attempts, inserted.link INTO @claimed;
SELECT c.event_id, c.attempts, c.link, ${EVENT_COLUMNS_SQL}
FROM @claimed AS c
INNER JOIN sacp.authorization_events AS e ON e.id = c.event_id;`;

/** Fila de envio do acompanhamento ao Cigam (sacp.erp_followups, banco REPTEC). */
export function createFollowupQueueRepository(getPool: () => Promise<sql.ConnectionPool>): FollowupQueue {
  const update = async (eventId: string, set: string, inputs: (request: sql.Request) => sql.Request = (r) => r) => {
    const request = (await getPool()).request().input('eventId', sql.UniqueIdentifier, eventId);
    await inputs(request).query(`UPDATE sacp.erp_followups SET ${set}, locked_until = NULL WHERE event_id = @eventId`);
  };
  return {
    async claimDue(limit, leaseMs) {
      const result = await (await getPool()).request()
        .input('limit', sql.Int, limit)
        .input('leaseMs', sql.Int, leaseMs)
        .query(CLAIM_SQL);
      return (result.recordset as Record<string, unknown>[]).map((row): PendingFollowup => ({
        eventId: String(row.event_id),
        attempts: Number(row.attempts),
        link: String(row.link ?? ''),
        snapshot: toSnapshot(row),
      }));
    },
    markSent(eventId) {
      return update(eventId, `status = 'sent', sent_at = SYSUTCDATETIME(), link = NULL, last_error = NULL`);
    },
    markRetry(eventId, nextAttemptAt, errorCode) {
      return update(eventId, 'next_attempt_at = @next, last_error = @error', (r) => r
        .input('next', sql.DateTime2(3), nextAttemptAt)
        .input('error', sql.VarChar(60), errorCode.slice(0, 60)));
    },
    markFailed(eventId, errorCode, options = {}) {
      const set = `status = 'failed', last_error = @error${options.clearLink ? ', link = NULL' : ''}`;
      return update(eventId, set, (r) => r
        .input('error', sql.VarChar(60), errorCode.slice(0, 60)));
    },
  };
}
