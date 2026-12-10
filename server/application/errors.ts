export type AppErrorCode =
  | 'VALIDATION'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'UPSTREAM'
  | 'UNAVAILABLE';

/** Erro esperado de caso de uso; a camada HTTP o mapeia para status e corpo JSON. */
export class AppError extends Error {
  constructor(
    readonly code: AppErrorCode,
    message: string,
    /** Propriedades extras mescladas ao corpo JSON (ex.: `replacements` no 409). */
    readonly details?: Record<string, unknown>,
    /** Código público estável (campo `code` do JSON); se ausente, usa o padrão do tipo. */
    readonly publicCode?: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}
