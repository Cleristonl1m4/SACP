import type { CigamUserOption } from './api';

/** O Cigam guarda o nome em 30 caracteres; acima disso o nome pode vir cortado. */
export const CIGAM_NAME_LIMIT = 30;
export const CIGAM_SEARCH_MIN = 2;
export const CIGAM_SEARCH_MAX = 60;

export function isNameTruncated(name: string): boolean {
  return name.trim().length >= CIGAM_NAME_LIMIT;
}

/** Texto da busca pronto para enviar, ou null se for curto demais. */
export function searchTerm(raw: string): string | null {
  const term = raw.trim();
  return term.length >= CIGAM_SEARCH_MIN ? term.slice(0, CIGAM_SEARCH_MAX) : null;
}

/** Motivo de o item não poder ser escolhido (null = selecionável). */
export function disabledReason(option: CigamUserOption): string | null {
  if (option.registered) return 'Já cadastrado no SACP';
  if (!option.validLogin) return 'Login fora do padrão; não pode ser cadastrado';
  return null;
}

/** Próximo índice selecionável ao navegar por teclado (circular); -1 se nenhum. */
export function nextEnabledIndex(options: CigamUserOption[], from: number, step: 1 | -1): number {
  const total = options.length;
  if (total === 0) return -1;
  for (let i = 1; i <= total; i++) {
    const index = (((from + step * i) % total) + total) % total;
    if (disabledReason(options[index]) === null) return index;
  }
  return -1;
}
