import { describe, expect, it } from 'vitest';
import { pageTokens, paginate } from './pagination';

const items = Array.from({ length: 23 }, (_, index) => index + 1);

describe('paginate', () => {
  it('recorta a primeira página', () => {
    expect(paginate(items, 1, 10)).toEqual({
      items: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], page: 1, totalPages: 3, totalItems: 23, from: 1, to: 10,
    });
  });

  it('última página parcial', () => {
    const slice = paginate(items, 3, 10);
    expect(slice.items).toEqual([21, 22, 23]);
    expect([slice.from, slice.to]).toEqual([21, 23]);
  });

  it('ajusta página fora do intervalo', () => {
    expect(paginate(items, 99, 10).page).toBe(3);
    expect(paginate(items, 0, 10).page).toBe(1);
    expect(paginate(items, Number.NaN, 10).page).toBe(1);
  });

  it('lista vazia tem uma página e nenhum item', () => {
    expect(paginate([], 1, 10)).toEqual({ items: [], page: 1, totalPages: 1, totalItems: 0, from: 0, to: 0 });
  });
});

describe('pageTokens', () => {
  it('poucas páginas: todas, sem reticências', () => {
    expect(pageTokens(2, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it('página no meio: reticências dos dois lados', () => {
    expect(pageTokens(10, 20)).toEqual([1, 'gap', 9, 10, 11, 'gap', 20]);
  });

  it('perto do início não cria reticência para um único número', () => {
    expect(pageTokens(3, 20)).toEqual([1, 2, 3, 4, 'gap', 20]);
  });

  it('uma página', () => {
    expect(pageTokens(1, 1)).toEqual([1]);
  });
});
