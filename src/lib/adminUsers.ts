import type { AdminProfile, AdminUser } from './api';

const LOGIN_PATTERN = /^[A-Za-z0-9._-]{1,100}$/;

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/** Filtro por nome ou login, sem diferenciar maiúsculas nem acentos. */
export function filterUsers(users: AdminUser[], query: string): AdminUser[] {
  const needle = normalize(query);
  if (!needle) return users;
  return users.filter(
    (user) => normalize(user.name).includes(needle) || normalize(user.login).includes(needle),
  );
}

export type UserSort = 'name-asc' | 'name-desc' | 'profile' | 'status';

export const USER_SORT_OPTIONS: { value: UserSort; label: string }[] = [
  { value: 'name-asc', label: 'Nome (A–Z)' },
  { value: 'name-desc', label: 'Nome (Z–A)' },
  { value: 'profile', label: 'Perfil (maior nível)' },
  { value: 'status', label: 'Ativos primeiro' },
];

const byName = (a: AdminUser, b: AdminUser) =>
  a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }) || a.login.localeCompare(b.login, 'pt-BR');

/** Nova lista ordenada; o desempate é sempre pelo nome (A–Z). */
export function sortUsers(users: readonly AdminUser[], sort: UserSort): AdminUser[] {
  const list = [...users];
  switch (sort) {
    case 'name-desc':
      return list.sort((a, b) => byName(b, a));
    case 'profile':
      return list.sort((a, b) => b.level - a.level || byName(a, b));
    case 'status':
      return list.sort((a, b) => Number(isActive(b)) - Number(isActive(a)) || byName(a, b));
    default:
      return list.sort(byName);
  }
}

/** Acesso liberado de fato: usuário e pessoa ativos. */
export function isActive(user: AdminUser): boolean {
  return user.active && user.personActive;
}

/** Login Cigam como o servidor espera: sem espaços nas pontas e em maiúsculas. */
export function normalizeLogin(login: string): string {
  return login.trim().toUpperCase();
}

export function validateLogin(login: string): string | null {
  const value = login.trim();
  if (!value) return 'Informe o login do Cigam.';
  if (!LOGIN_PATTERN.test(value)) return 'Use letras, números, ponto, hífen ou sublinhado, sem espaços.';
  return null;
}

export function validateFullName(name: string): string | null {
  const length = name.trim().length;
  if (length < 3) return 'Informe o nome completo (ao menos 3 letras).';
  if (length > 200) return 'O nome pode ter no máximo 200 caracteres.';
  return null;
}

/** Perfis que o administrador logado pode conceder. */
export function grantableProfiles(profiles: AdminProfile[]): AdminProfile[] {
  return profiles.filter((profile) => profile.grantable);
}

/** Maior nível concedível; usuários acima dele não podem ser alterados. */
export function maxGrantableLevel(profiles: AdminProfile[]): number {
  return profiles.reduce((max, profile) => (profile.grantable ? Math.max(max, profile.level) : max), 0);
}

export function canEditUser(user: AdminUser, profiles: AdminProfile[]): boolean {
  return !user.isSelf && user.level <= maxGrantableLevel(profiles);
}

/** True quando o novo perfil tem nível menor que o atual (redução de acesso). */
export function isProfileReduction(
  current: AdminUser,
  nextProfile: string,
  profiles: AdminProfile[],
): boolean {
  const next = profiles.find((profile) => profile.name === nextProfile);
  return !!next && next.level < current.level;
}

export type EditChange = 'none' | 'safe' | 'confirm';

/** Alteração que exige confirmação explícita: desativar ou reduzir o perfil. */
export function classifyEdit(
  current: AdminUser,
  next: { profile: string; active: boolean },
  profiles: AdminProfile[],
): EditChange {
  const profileChanged = next.profile !== current.profile;
  const activeChanged = next.active !== current.active;
  if (!profileChanged && !activeChanged) return 'none';
  const deactivating = current.active && !next.active;
  return deactivating || (profileChanged && isProfileReduction(current, next.profile, profiles))
    ? 'confirm'
    : 'safe';
}
