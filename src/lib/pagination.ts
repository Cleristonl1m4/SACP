export interface PageSlice<T> {
  items: T[];
  /** Página atual (1-based), já limitada ao intervalo válido. */
  page: number;
  totalPages: number;
  totalItems: number;
  /** Posição (1-based) do primeiro e do último item exibidos; 0 quando vazio. */
  from: number;
  to: number;
}

/** Recorta a página pedida; páginas fora do intervalo são ajustadas para a primeira ou a última. */
export function paginate<T>(items: readonly T[], page: number, pageSize: number): PageSlice<T> {
  const size = Math.max(1, Math.floor(pageSize));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / size));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), totalPages);
  const start = (current - 1) * size;
  const slice = items.slice(start, start + size);
  return {
    items: slice,
    page: current,
    totalPages,
    totalItems,
    from: slice.length ? start + 1 : 0,
    to: start + slice.length,
  };
}

export type PageToken = number | 'gap';

/**
 * Números de página a exibir: sempre a primeira e a última, a atual e as vizinhas;
 * trechos omitidos viram 'gap' (reticências). Ex.: 1 … 4 5 6 … 20.
 */
export function pageTokens(page: number, totalPages: number, siblings = 1): PageToken[] {
  if (totalPages <= 1) return [1];
  const pages = new Set<number>([1, totalPages]);
  for (let p = page - siblings; p <= page + siblings; p++) {
    if (p >= 1 && p <= totalPages) pages.add(p);
  }
  const sorted = [...pages].sort((a, b) => a - b);
  const tokens: PageToken[] = [];
  sorted.forEach((p, index) => {
    const previous = sorted[index - 1];
    if (previous !== undefined && p - previous === 2) tokens.push(previous + 1);
    else if (previous !== undefined && p - previous > 2) tokens.push('gap');
    tokens.push(p);
  });
  return tokens;
}
