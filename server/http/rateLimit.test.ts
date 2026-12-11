import { describe, expect, it } from 'vitest';
import { RateLimiter, normalizeIp } from './rateLimit.js';

function setup(max = 3) {
  let time = 0;
  const limiter = new RateLimiter({ max, windowMs: 1000, now: () => time });
  return { limiter, advance: (ms: number) => { time += ms; } };
}

describe('RateLimiter', () => {
  it('bloqueia após N eventos e informa Retry-After', () => {
    const { limiter } = setup();
    for (let i = 0; i < 3; i++) {
      expect(limiter.isBlocked('k')).toBe(false);
      limiter.record('k');
    }
    expect(limiter.isBlocked('k')).toBe(true);
    expect(limiter.retryAfterSeconds('k')).toBe(1);
    expect(limiter.isBlocked('outra')).toBe(false);
  });

  it('reseta após sucesso', () => {
    const { limiter } = setup();
    for (let i = 0; i < 3; i++) limiter.record('k');
    limiter.reset('k');
    expect(limiter.isBlocked('k')).toBe(false);
  });

  it('libera quando a janela expira', () => {
    const { limiter, advance } = setup();
    for (let i = 0; i < 3; i++) limiter.record('k');
    advance(999);
    expect(limiter.isBlocked('k')).toBe(true);
    advance(2);
    expect(limiter.isBlocked('k')).toBe(false);
  });

  it('sweep remove entradas expiradas', () => {
    const { limiter, advance } = setup();
    limiter.record('k');
    advance(2000);
    limiter.sweep();
    expect((limiter as unknown as { hits: Map<string, number[]> }).hits.size).toBe(0);
  });

  it('release desfaz a última reserva', () => {
    const { limiter } = setup(2);
    limiter.record('k');
    limiter.record('k');
    expect(limiter.isBlocked('k')).toBe(true);
    limiter.release('k');
    expect(limiter.isBlocked('k')).toBe(false);
  });

  it('teto rígido de chaves descarta as mais antigas', () => {
    const limiter = new RateLimiter({ max: 3, windowMs: 1000, maxKeys: 3 });
    for (const key of ['a', 'b', 'c', 'd']) limiter.record(key);
    expect(limiter.size()).toBe(3);
    limiter.record('a');
    expect(limiter.size()).toBe(3);
  });
});

describe('normalizeIp', () => {
  it('mantém IPv4 e converte IPv4-mapeado', () => {
    expect(normalizeIp('203.0.113.9')).toBe('203.0.113.9');
    expect(normalizeIp('::ffff:203.0.113.9')).toBe('203.0.113.9');
    expect(normalizeIp(undefined)).toBe('unknown');
  });
  it('reduz IPv6 ao prefixo /64', () => {
    expect(normalizeIp('2001:db8:1:2:aaaa:bbbb:cccc:dddd')).toBe('2001:db8:1:2::/64');
    expect(normalizeIp('2001:db8:1:2:1::1')).toBe('2001:db8:1:2::/64');
    expect(normalizeIp('2001:DB8::5')).toBe('2001:db8:0:0::/64');
    expect(normalizeIp('::1')).toBe('0:0:0:0::/64');
  });
});
