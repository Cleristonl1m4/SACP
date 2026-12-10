import { AppError } from '../application/errors.js';
import type { CigamAuthClient } from '../application/ports.js';
import type { CigamUser } from '../domain/types.js';

export interface CigamAuthClientOptions {
  loginUrl?: string;
  timeoutMs: number;
  fetchImpl?: typeof fetch;
  /** Tamanho máximo do corpo da resposta, em bytes (padrão 64 KB). */
  maxResponseBytes?: number;
}

const INVALID_RESPONSE = 'A API Cigam retornou uma resposta inválida.';

/** Lê o corpo como texto, abortando se passar do limite (antes do parse). */
async function readLimitedText(response: Response, maxBytes: number): Promise<string> {
  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error('too large');
  }
  if (!response.body) {
    const text = await response.text();
    if (Buffer.byteLength(text) > maxBytes) throw new Error('too large');
    return text;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new Error('too large');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** Cliente da API de login do Cigam. Mensagens de erro são genéricas (sem detalhes do upstream). */
export function createCigamAuthClient(options: CigamAuthClientOptions): CigamAuthClient {
  const doFetch = options.fetchImpl ?? fetch;
  const maxBytes = options.maxResponseBytes ?? 64 * 1024;
  return {
    async authenticate(username, password) {
      if (!options.loginUrl) {
        throw new AppError('UNAVAILABLE', 'Autenticação Cigam não configurada. Contate o administrador.');
      }
      let response: Response;
      try {
        response = await doFetch(options.loginUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ NomeUsuario: username, Senha: password }),
          redirect: 'error', // nunca reenviar credenciais para outro destino
          signal: AbortSignal.timeout(options.timeoutMs),
        });
      } catch {
        throw new AppError('UPSTREAM', 'Não foi possível conectar à API de autenticação Cigam.');
      }
      if (!(response.headers.get('content-type') ?? '').toLowerCase().includes('application/json')) {
        await response.body?.cancel().catch(() => undefined);
        throw new AppError('UPSTREAM', INVALID_RESPONSE);
      }
      let payload: unknown;
      try {
        payload = JSON.parse(await readLimitedText(response, maxBytes));
      } catch {
        throw new AppError('UPSTREAM', INVALID_RESPONSE);
      }
      if (!payload || typeof payload !== 'object') throw new AppError('UPSTREAM', INVALID_RESPONSE);
      const result = payload as { success?: boolean; data?: unknown };
      const first = Array.isArray(result.data) ? result.data[0] : undefined;
      if (!response.ok || !result.success || !first || typeof first !== 'object') return null;
      return first as CigamUser;
    },
  };
}
