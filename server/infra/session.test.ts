import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { User } from '../domain/types.js';
import { createSessionManager } from './session.js';

const secret = 'x'.repeat(40);
const user: User = { id: '7', name: 'Ana', loginUsuario: 'ana', tipoAcesso: 'Ambos', role: 'autorizador' };

function setup() {
  let time = 1_000_000;
  const manager = createSessionManager({ secret, ttlSeconds: 60, cookieSecure: false, now: () => time });
  return { manager, advance: (ms: number) => { time += ms; } };
}
const header = (cookie: string) => cookie.split(';')[0];

describe('sessão', () => {
  it('aceita assinatura válida e define atributos do cookie', () => {
    const { manager } = setup();
    const { cookie, session } = manager.issue(user);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).not.toContain('Secure');
    expect(session.jti.length).toBeGreaterThan(10);
    expect(manager.read(header(cookie))?.user).toEqual(user);
  });

  it('Secure configurável', () => {
    const m = createSessionManager({ secret, ttlSeconds: 60, cookieSecure: true });
    expect(m.issue(user).cookie).toContain('; Secure');
  });

  it('rejeita assinatura adulterada', () => {
    const { manager } = setup();
    const value = header(manager.issue(user).cookie);
    const [name, rest] = value.split('=');
    const [payload, sig] = rest.split('.');
    const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(payload, 'base64url').toString()), user: { ...user, id: '8' } })).toString('base64url');
    expect(manager.read(`${name}=${forged}.${sig}`)).toBeUndefined();
    expect(manager.read(`${name}=${payload}.${sig.slice(0, -2)}AA`)).toBeUndefined();
  });

  it('rejeita expirada', () => {
    const { manager, advance } = setup();
    const value = header(manager.issue(user).cookie);
    advance(61_000);
    expect(manager.read(value)).toBeUndefined();
  });

  it('rejeita após logout (revogada)', () => {
    const { manager } = setup();
    const { cookie, session } = manager.issue(user);
    manager.revoke(session);
    expect(manager.read(header(cookie))).toBeUndefined();
  });

  it('rejeita payload malformado mesmo com assinatura válida', () => {
    const { manager } = setup();
    const forge = (obj: unknown) => {
      const payload = Buffer.from(JSON.stringify(obj)).toString('base64url');
      const sig = createHmac('sha256', secret).update(payload).digest('base64url');
      return `sacp_session=${payload}.${sig}`;
    };
    expect(manager.read(forge({ user, exp: 9e12 }))).toBeUndefined(); // sem jti/iat
    expect(manager.read(forge({ user: { id: 1 }, jti: 'a', iat: 1, exp: 9e12 }))).toBeUndefined();
    expect(manager.read(forge({ user: { ...user, role: 'root' }, jti: 'a', iat: 1, exp: 9e12 }))).toBeUndefined();
    expect(manager.read(forge('texto'))).toBeUndefined();
    expect(manager.read('sacp_session=abc')).toBeUndefined();
    expect(manager.read(undefined)).toBeUndefined();
  });
});
