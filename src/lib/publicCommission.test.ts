import { describe, expect, it } from 'vitest';
import { fetchPublicCommission, tokenFromHash } from './publicCommission';

const TOKEN = 'a'.repeat(43);

describe('link público da comissão', () => {
  it('lê o token do fragmento', () => {
    expect(tokenFromHash(`#${TOKEN}`)).toBe(TOKEN);
    expect(tokenFromHash('')).toBeNull();
    expect(tokenFromHash('#curto')).toBeNull();
    expect(tokenFromHash(`#${TOKEN}x`)).toBeNull();
  });

  it('envia o token no corpo, sem cookie, e traduz as respostas', async () => {
    let init: RequestInit | undefined;
    const fetcher = (status: number, body: unknown = {}) => (async (_url: unknown, options?: RequestInit) => {
      init = options;
      return new Response(JSON.stringify(body), { status });
    }) as typeof fetch;
    expect(await fetchPublicCommission(TOKEN, fetcher(200, { orderNumber: '1' }))).toEqual({ status: 'ok', data: { orderNumber: '1' } });
    expect(init).toMatchObject({ method: 'POST', credentials: 'omit', body: JSON.stringify({ token: TOKEN }) });
    expect(await fetchPublicCommission(TOKEN, fetcher(404))).toEqual({ status: 'not_found' });
    expect(await fetchPublicCommission(TOKEN, fetcher(429))).toEqual({ status: 'rate_limited' });
    expect(await fetchPublicCommission(TOKEN, fetcher(503))).toEqual({ status: 'error' });
    expect(await fetchPublicCommission(TOKEN, (async () => { throw new Error('rede'); }) as typeof fetch)).toEqual({ status: 'error' });
  });
});
