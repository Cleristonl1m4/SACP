import type { Logger } from '../application/ports.js';

/**
 * Log estruturado: uma linha JSON por evento. Chamadores nunca devem passar senhas,
 * cookies, corpos de requisição ou connection strings.
 */
export function createJsonLogger(
  write: (level: 'info' | 'warn' | 'error', line: string) => void = (level, line) => {
    (level === 'info' ? console.log : console.error)(line);
  },
  now: () => Date = () => new Date(),
): Logger {
  const emit = (level: 'info' | 'warn' | 'error') => (event: string, fields: Record<string, unknown> = {}) => {
    write(level, JSON.stringify({ ts: now().toISOString(), level, event, ...fields }));
  };
  return { info: emit('info'), warn: emit('warn'), error: emit('error') };
}

export const silentLogger: Logger = { info() {}, warn() {}, error() {} };
