/** Percentual entre 0 e 100, finito, com no máximo duas casas decimais. */
export function isValidPercent(value: unknown): value is number {
  return typeof value === 'number'
    && Number.isFinite(value)
    && value >= 0
    && value <= 100
    && Math.abs(value * 100 - Math.round(value * 100)) <= 1e-8;
}
