export type ParsePercentResult =
  | { ok: true; value: number }
  | { ok: false; reason: string };

const PERCENT_PATTERN = /^\d{1,3}(?:[.,]\d{1,2})?$/;

/**
 * Valida e converte um percentual digitado (vírgula ou ponto decimal).
 * Aceita 0–100 com até duas casas. Rejeita vazio, separadores de milhar
 * ("1.000,5"), múltiplos separadores ("1,2,3"), sinais e texto.
 */
export function parsePercent(raw: string): ParsePercentResult {
  const text = (raw ?? '').trim();
  if (text === '') return { ok: false, reason: 'informe o percentual' };
  if (!PERCENT_PATTERN.test(text)) {
    return {
      ok: false,
      reason: 'use um número entre 0 e 100, com até duas casas decimais',
    };
  }
  const value = Number(text.replace(',', '.'));
  if (value < 0 || value > 100) {
    return { ok: false, reason: 'o percentual deve estar entre 0 e 100' };
  }
  return { ok: true, value };
}
