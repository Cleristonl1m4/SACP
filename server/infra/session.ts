import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Session, SessionManager } from '../application/ports.js';
import type { Role, User } from '../domain/types.js';

export const SESSION_COOKIE_NAME = 'sacp_session';

export interface SessionOptions {
  secret: string;
  ttlSeconds: number;
  cookieSecure: boolean;
  now?: () => number;
}

const ROLES: readonly string[] = ['administrador', 'autorizador', 'consulta'] satisfies Role[];

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

/** Valida o formato do payload decodificado antes de aceitá-lo. */
function parseSession(value: unknown): Session | undefined {
  if (!value || typeof value !== 'object') return;
  const { user, jti, iat, exp } = value as Record<string, unknown>;
  if (!isNonEmptyString(jti) || typeof iat !== 'number' || typeof exp !== 'number'
    || !Number.isFinite(iat) || !Number.isFinite(exp)) return;
  if (!user || typeof user !== 'object') return;
  const u = user as Record<string, unknown>;
  if (!isNonEmptyString(u.id) || !isNonEmptyString(u.name) || !isNonEmptyString(u.loginUsuario)
    || typeof u.tipoAcesso !== 'string' || typeof u.role !== 'string' || !ROLES.includes(u.role)) return;
  return {
    user: {
      id: u.id,
      name: u.name,
      loginUsuario: u.loginUsuario,
      tipoAcesso: u.tipoAcesso,
      role: u.role as Role,
    },
    jti,
    iat,
    exp,
  };
}

/**
 * Sessão em cookie assinado (HMAC-SHA256). A lista de revogação (logout) fica em memória
 * e é, portanto, POR INSTÂNCIA: não sobrevive a reinício nem é compartilhada entre réplicas.
 */
export function createSessionManager(options: SessionOptions): SessionManager {
  const now = options.now ?? Date.now;
  const revoked = new Map<string, number>(); // jti -> exp (ms)
  const secure = options.cookieSecure ? '; Secure' : '';

  const sign = (value: string) => createHmac('sha256', options.secret).update(value).digest('base64url');

  function purgeExpired() {
    const current = now();
    for (const [jti, exp] of revoked) if (exp <= current) revoked.delete(jti);
  }

  return {
    issue(user: User) {
      const iat = now();
      const session: Session = {
        user,
        jti: randomBytes(16).toString('base64url'),
        iat,
        exp: iat + options.ttlSeconds * 1000,
      };
      const payload = Buffer.from(JSON.stringify(session)).toString('base64url');
      const cookie = `${SESSION_COOKIE_NAME}=${payload}.${sign(payload)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${options.ttlSeconds}${secure}`;
      return { cookie, session };
    },

    read(cookieHeader) {
      const raw = cookieHeader?.split(';').map((part) => part.trim())
        .find((part) => part.startsWith(`${SESSION_COOKIE_NAME}=`))?.slice(SESSION_COOKIE_NAME.length + 1);
      if (!raw) return;
      const parts = raw.split('.');
      if (parts.length !== 2 || !parts[0] || !parts[1]) return;
      const [payload, signature] = parts;
      const expected = Buffer.from(sign(payload));
      const actual = Buffer.from(signature);
      if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return;
      let session: Session | undefined;
      try {
        session = parseSession(JSON.parse(Buffer.from(payload, 'base64url').toString()));
      } catch { return; }
      if (!session || session.exp <= now() || revoked.has(session.jti)) return;
      return session;
    },

    revoke(session) {
      purgeExpired();
      if (session.exp > now()) revoked.set(session.jti, session.exp);
    },

    clearCookie() {
      return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
    },
  };
}
