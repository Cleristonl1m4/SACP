/** Planilha simples (uma aba) a exportar; o formato do arquivo fica na infraestrutura (infra/xlsx.ts). */
export type SpreadsheetColumnType = 'text' | 'integer' | 'money' | 'percent' | 'quantity' | 'date' | 'datetime';

export interface SpreadsheetColumn {
  header: string;
  type: SpreadsheetColumnType;
  /** Largura em caracteres. */
  width: number;
}

/**
 * Valores por tipo: text → string; integer/money/percent/quantity → number;
 * date → 'AAAA-MM-DD'; datetime → 'AAAA-MM-DD HH:mm' (hora local, já convertida). null = célula vazia.
 */
export type SpreadsheetCell = string | number | null;

export interface Spreadsheet {
  name: string;
  columns: readonly SpreadsheetColumn[];
  rows: readonly (readonly SpreadsheetCell[])[];
}
