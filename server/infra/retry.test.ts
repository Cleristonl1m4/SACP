import { describe, expect, it } from 'vitest';
import { isDeadlockError, isRetryableReadError, withDeadlockRetry } from './retry.js';

const deadlock = () => Object.assign(new Error('was deadlocked'), { number: 1205 });
const noSleep = { sleep: async () => {} };

describe('withDeadlockRetry', () => {
  it('reconhece o deadlock no erro ou no originalError do mssql', () => {
    expect(isDeadlockError(deadlock())).toBe(true);
    expect(isDeadlockError({ originalError: { number: 1205 } })).toBe(true);
    expect(isDeadlockError(Object.assign(new Error('timeout'), { code: 'ETIMEOUT' }))).toBe(false);
    expect(isDeadlockError(null)).toBe(false);
  });

  it('repete após deadlock e devolve o resultado', async () => {
    let calls = 0;
    const result = await withDeadlockRetry(async () => {
      calls++;
      if (calls < 3) throw deadlock();
      return 'ok';
    }, noSleep);
    expect(result).toBe('ok');
    expect(calls).toBe(3);
  });

  it('desiste após o limite de tentativas', async () => {
    let calls = 0;
    await expect(withDeadlockRetry(async () => {
      calls++;
      throw deadlock();
    }, { ...noSleep, retries: 2 })).rejects.toThrow('was deadlocked');
    expect(calls).toBe(3);
  });

  it('repete a leitura NOLOCK interrompida por movimentação de dados (601)', async () => {
    let calls = 0;
    const result = await withDeadlockRetry(async () => {
      calls++;
      if (calls < 2) throw Object.assign(new Error('data movement'), { originalError: { number: 601 } });
      return 'ok';
    }, noSleep);
    expect(result).toBe('ok');
    expect(calls).toBe(2);
    expect(isRetryableReadError({ number: 601 })).toBe(true);
    expect(isDeadlockError({ number: 601 })).toBe(false);
  });

  it('não repete outros erros', async () => {
    let calls = 0;
    await expect(withDeadlockRetry(async () => {
      calls++;
      throw new Error('Invalid object name');
    }, noSleep)).rejects.toThrow('Invalid object name');
    expect(calls).toBe(1);
  });
});
