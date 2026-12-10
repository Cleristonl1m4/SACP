/** Número do erro do SQL Server para "transação escolhida como vítima de deadlock". */
export const SQL_DEADLOCK_ERROR = 1205;
/** "Could not continue scan with NOLOCK due to data movement": leitura NOLOCK pode ser repetida. */
export const SQL_NOLOCK_DATA_MOVEMENT_ERROR = 601;

/** Número do erro do SQL Server (`number` do mssql ou do erro original do driver). */
export function errorNumber(error: unknown): unknown {
  if (!error || typeof error !== 'object') return undefined;
  const { number, originalError } = error as { number?: unknown; originalError?: { number?: unknown } };
  return number ?? originalError?.number;
}

export function isDeadlockError(error: unknown): boolean {
  return errorNumber(error) === SQL_DEADLOCK_ERROR;
}

/** Erros transitórios de LEITURA que podem ser repetidos com segurança. */
export function isRetryableReadError(error: unknown): boolean {
  const number = errorNumber(error);
  return number === SQL_DEADLOCK_ERROR || number === SQL_NOLOCK_DATA_MOVEMENT_ERROR;
}

/**
 * Repete uma operação SOMENTE LEITURA quando o SQL Server a escolhe como vítima de deadlock
 * (comum ao ler tabelas do ERP enquanto ele grava). Qualquer outro erro é propagado na hora.
 * Não usar em gravações: repetir uma escrita mudaria a semântica da transação.
 */
export async function withDeadlockRetry<T>(
  operation: () => Promise<T>,
  { retries = 2, delayMs = 100, sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)) } = {},
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (attempt >= retries || !isRetryableReadError(error)) throw error;
      await sleep(delayMs * (attempt + 1));
    }
  }
}
