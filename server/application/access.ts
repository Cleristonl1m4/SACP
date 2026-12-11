import { accessLoginKey, roleFromProfile } from '../domain/roles.js';
import type { Role } from '../domain/types.js';
import { AppError } from './errors.js';
import type { AccessRepository } from './ports.js';

export const ACCESS_DENIED_MESSAGE = 'Seu usuário não tem acesso ao SACP. Procure o administrador do sistema.';

export interface RoleAccess {
  role: Role;
  /** Última mudança no acesso do login no cadastro (epoch ms, UTC); null se desconhecida. */
  changedAt: number | null;
}

/**
 * Papel do usuário no SACP segundo o cadastro central, com o marco da última mudança no acesso.
 * Falha fechada: sem cadastro, acesso não liberado ou perfil desconhecido => 403.
 * Erro de banco propaga (o login não é concedido).
 */
export async function resolveAccess(access: AccessRepository, cigamLogin: string): Promise<RoleAccess> {
  const record = await access.findByLogin(accessLoginKey(cigamLogin));
  const role = record?.granted ? roleFromProfile(record.profile) : null;
  if (!record || !role) throw new AppError('FORBIDDEN', ACCESS_DENIED_MESSAGE, undefined, 'ACCESS_DENIED');
  return { role, changedAt: record.changedAt ?? null };
}

export async function resolveRole(access: AccessRepository, cigamLogin: string): Promise<Role> {
  return (await resolveAccess(access, cigamLogin)).role;
}

export type RoleChecker = ((cigamLogin: string) => Promise<Role>) & {
  /** Como a função, mas devolve também o marco da última mudança no acesso (para descartar sessões antigas). */
  detail(cigamLogin: string): Promise<RoleAccess>;
  /** Grava no cache o papel recém-lido do cadastro (ex.: no login), substituindo uma recusa antiga. */
  remember(cigamLogin: string, role: Role, changedAt?: number | null): void;
  /** Remove o login do cache: a próxima requisição relê o cadastro (ex.: após alterar o acesso dele). */
  forget(cigamLogin: string): void;
};

/**
 * resolveRole com cache curto por login, para revalidar a sessão a cada requisição sem
 * consultar o banco toda vez. Guarda papel e também recusa (ACCESS_DENIED) até `ttlMs`;
 * erro de banco não é guardado (propaga e a requisição falha).
 * `forget` incrementa uma geração por login: leitura iniciada antes dele não grava no cache.
 */
export function createRoleChecker(
  access: AccessRepository,
  options: { ttlMs?: number; now?: () => number } = {},
): RoleChecker {
  const ttlMs = options.ttlMs ?? 60_000;
  const now = options.now ?? Date.now;
  type Entry = { role: Role | null; changedAt: number | null; expiresAt: number };
  const cache = new Map<string, Entry>();
  const generations = new Map<string, number>();
  const detail = async (cigamLogin: string): Promise<RoleAccess> => {
    const key = accessLoginKey(cigamLogin);
    const time = now();
    let entry = cache.get(key);
    if (!entry || entry.expiresAt <= time) {
      const generation = generations.get(key) ?? 0;
      let fresh: Entry;
      try {
        const resolved = await resolveAccess(access, key);
        fresh = { role: resolved.role, changedAt: resolved.changedAt, expiresAt: time + ttlMs };
      } catch (error) {
        if (!(error instanceof AppError && error.publicCode === 'ACCESS_DENIED')) throw error;
        fresh = { role: null, changedAt: null, expiresAt: time + ttlMs };
      }
      entry = fresh;
      if ((generations.get(key) ?? 0) === generation) {
        cache.set(key, entry);
        if (cache.size > 5_000) {
          for (const [k, v] of cache) if (v.expiresAt <= time) cache.delete(k);
        }
      }
    }
    if (!entry.role) throw new AppError('FORBIDDEN', ACCESS_DENIED_MESSAGE, undefined, 'ACCESS_DENIED');
    return { role: entry.role, changedAt: entry.changedAt };
  };
  const check = async (cigamLogin: string): Promise<Role> => (await detail(cigamLogin)).role;
  return Object.assign(check, {
    detail,
    remember(cigamLogin: string, role: Role, changedAt: number | null = null) {
      cache.set(accessLoginKey(cigamLogin), { role, changedAt, expiresAt: now() + ttlMs });
    },
    forget(cigamLogin: string) {
      const key = accessLoginKey(cigamLogin);
      cache.delete(key);
      generations.set(key, (generations.get(key) ?? 0) + 1);
    },
  });
}
