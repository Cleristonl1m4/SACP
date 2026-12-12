import { describe, expect, it } from 'vitest';
import { parsePercent } from './percent';

describe('parsePercent', () => {
  it.each([
    ['0', 0],
    ['5', 5],
    ['5,5', 5.5],
    ['5.50', 5.5],
    [' 2,25 ', 2.25],
    ['100', 100],
  ])('aceita %s', (raw, expected) => {
    expect(parsePercent(raw)).toEqual({ ok: true, value: expected });
  });

  it.each(['', '   ', '1,2,3', '1.000,5', '100,01', '101', '-1', 'abc', '5,555', '1e2'])(
    'rejeita %j',
    (raw) => {
      expect(parsePercent(raw).ok).toBe(false);
    },
  );
});
