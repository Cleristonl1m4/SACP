export interface ReplacementConflict {
  error: string;
  replacements: Array<{
    orderNumber: string;
    lineSequence: string;
    previousPercent: number | undefined;
    requestedPercent: number | undefined;
  }>;
}

/**
 * Monta o corpo da resposta 409: itens que já possuem autorização vigente,
 * com o percentual atual e o solicitado.
 */
export function buildReplacementConflict(
  orderNumber: string,
  replacedSequences: readonly string[],
  existing: ReadonlyMap<string, number>,
  requested: ReadonlyMap<string, number>,
): ReplacementConflict {
  return {
    error: 'Este pedido já possui autorização para um ou mais itens.',
    replacements: replacedSequences.map((sequence) => ({
      orderNumber,
      lineSequence: sequence,
      previousPercent: existing.get(sequence),
      requestedPercent: requested.get(sequence),
    })),
  };
}
