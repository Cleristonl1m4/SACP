export const EMAIL_LOGIN_MESSAGE = 'Use seu nome de usuário Cigam. O login não aceita e-mail.';

/** O login aceita apenas o nome de usuário Cigam: qualquer valor com "@" é tratado como e-mail. */
export function looksLikeEmail(value: string): boolean {
  return value.includes('@');
}
