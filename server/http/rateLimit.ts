import { isIPv6 } from 'node:net';

export interface RateLimiterOptions {
  max: number;
  windowMs: number;
  now?: () => number;
  /** Teto rígido de chaves; ao atingir, descarta as mais antigas (ordem do Map). */
  maxKeys?: number;
}

const DEFAULT_MAX_KEYS = 10_000;

/**
 * Normaliza o IP para a chave do limitador: IPv4-mapeado vira IPv4 e IPv6 é reduzido
 * ao prefixo /64 (um cliente IPv6 controla um /64 inteiro).
 */
export function normalizeIp(ip: string | undefined): string {
  if (!ip) return 'unknown';
  let value = ip.split('%')[0].toLowerCase();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(value);
  if (mapped) return mapped[1];
  if (!isIPv6(value)) return value;
  const [head, tail] = value.split('::');
  const headGroups = head ? head.split(':') : [];
  const tailGroups = tail === undefined ? [] : tail ? tail.split(':') : [];
  const groups = tail === undefined
    ? headGroups
    : [...headGroups, ...Array(Math.max(0, 8 - headGroups.length - tailGroups.length)).fill('0'), ...tailGroups];
  value = groups.slice(0, 4).map((group) => parseInt(group || '0', 16).toString(16)).join(':');
  return `${value}::/64`;
}

/**
 * Limitador em memória (janela deslizante por chave). Por instância: não é compartilhado
 * entre réplicas. `record` registra um evento; `isBlocked`/`retryAfterSeconds` indicam se a
 * chave atingiu o máximo na janela; `release` desfaz o último evento (reserva que não virou falha).
 */
export class RateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly now: () => number;
  private readonly maxKeys: number;

  constructor(private readonly options: RateLimiterOptions) {
    this.now = options.now ?? Date.now;
    this.maxKeys = options.maxKeys ?? DEFAULT_MAX_KEYS;
  }

  private live(key: string): number[] {
    const list = this.hits.get(key);
    if (!list) return [];
    const cutoff = this.now() - this.options.windowMs;
    const fresh = list.filter((time) => time > cutoff);
    if (fresh.length) this.hits.set(key, fresh);
    else this.hits.delete(key);
    return fresh;
  }

  /** Segundos até a chave ser liberada; 0 se não bloqueada. */
  retryAfterSeconds(key: string): number {
    const list = this.live(key);
    if (list.length < this.options.max) return 0;
    const releaseAt = list[list.length - this.options.max] + this.options.windowMs;
    return Math.max(1, Math.ceil((releaseAt - this.now()) / 1000));
  }

  isBlocked(key: string): boolean {
    return this.retryAfterSeconds(key) > 0;
  }

  record(key: string): void {
    const list = this.live(key);
    if (!list.length) {
      while (this.hits.size >= this.maxKeys) {
        const oldest = this.hits.keys().next().value;
        if (oldest === undefined) break;
        this.hits.delete(oldest);
      }
    }
    list.push(this.now());
    if (list.length > this.options.max) list.splice(0, list.length - this.options.max);
    this.hits.set(key, list);
  }

  /** Desfaz o evento mais recente da chave. */
  release(key: string): void {
    const list = this.hits.get(key);
    if (!list) return;
    list.pop();
    if (!list.length) this.hits.delete(key);
  }

  reset(key: string): void {
    this.hits.delete(key);
  }

  /** Remove entradas cujos eventos já saíram da janela (chamado pelo timer). */
  sweep(): void {
    for (const key of [...this.hits.keys()]) this.live(key);
  }

  size(): number {
    return this.hits.size;
  }

  /** Limpeza periódica; o timer não mantém o processo vivo. */
  startCleanup(intervalMs = 60_000): NodeJS.Timeout {
    const timer = setInterval(() => this.sweep(), intervalMs);
    timer.unref();
    return timer;
  }
}
