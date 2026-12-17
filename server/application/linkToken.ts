import { createHash, randomBytes } from 'node:crypto';
import { LINK_TOKEN_PATTERN } from '../domain/followup.js';

/** Novo token do link público: 256 bits aleatórios em base64url. */
export function newLinkToken(): string {
  return randomBytes(32).toString('base64url');
}

/** SHA-256 do token: é só isso que o banco guarda e consulta. */
export function hashLinkToken(token: string): Buffer {
  return createHash('sha256').update(token, 'utf8').digest();
}

export function isLinkToken(value: unknown): value is string {
  return typeof value === 'string' && LINK_TOKEN_PATTERN.test(value);
}
