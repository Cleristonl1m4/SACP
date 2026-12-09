export const ORDER_NUMBER_MAX_LENGTH = 20;
export const LINE_SEQUENCE_MAX_LENGTH = 40;
export const FILTER_LIMITS = { number: 20, representative: 100, client: 100 } as const;

/** Número de pedido do CIGAM (char(12), ex.: 346999, EC012345, CT012345): letras e dígitos, até 20 caracteres. */
export function isValidOrderNumber(value: unknown): value is string {
  return typeof value === 'string'
    && value.length > 0
    && value.length <= ORDER_NUMBER_MAX_LENGTH
    && /^[A-Za-z0-9]+$/.test(value);
}

/** Sequência do item: dígitos com parte decimal opcional, até 40 caracteres. */
export function isValidLineSequence(value: unknown): value is string {
  return typeof value === 'string'
    && value.length > 0
    && value.length <= LINE_SEQUENCE_MAX_LENGTH
    && /^\d+(\.\d+)?$/.test(value);
}

/** Login Cigam devolvido pela API de autenticação: letras, números, ponto, hífen e sublinhado. */
export function isValidCigamLogin(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9._-]{1,100}$/.test(value);
}

export const EMAIL_LOGIN_MESSAGE = 'Use seu nome de usuário Cigam. O login não aceita e-mail.';

/** O login aceita apenas o nome de usuário Cigam: qualquer valor com "@" é tratado como e-mail e recusado. */
export function looksLikeEmail(value: string): boolean {
  return value.includes('@');
}

/** Escapa curingas do LIKE do SQL Server (use com `ESCAPE N'\'`). */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_[]/g, (char) => `\\${char}`);
}
