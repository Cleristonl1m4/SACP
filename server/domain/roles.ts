import type { CigamUser, PublicUser, Role, User } from './types.js';

/** Perfis do projeto SACP no cadastro central (ACESSO_Perfil) -> papel da aplicação. */
const ROLE_BY_PROFILE: Readonly<Record<string, Role>> = {
  Administrador: 'administrador',
  Autorizador: 'autorizador',
  Consulta: 'consulta',
};

/** Papel a partir do perfil do cadastro; null para perfil desconhecido (falha fechada). */
export function roleFromProfile(profile: unknown): Role | null {
  if (typeof profile !== 'string') return null;
  return Object.hasOwn(ROLE_BY_PROFILE, profile) ? ROLE_BY_PROFILE[profile] : null;
}

/** Quem pode informar e confirmar o percentual de comissão. */
export function canAuthorize(role: Role | undefined): boolean {
  return role === 'autorizador' || role === 'administrador';
}

/**
 * Quem vê a lista de pedidos (semana atual ou período) e usa os filtros de representante,
 * cliente e período. O Autorizador só pesquisa pelo número completo do pedido.
 */
export function canBrowseOrders(role: Role | undefined): boolean {
  return role === 'administrador';
}

/**
 * Quem usa o relatório de comissões (tela e XLSX): Administrador e Consulta.
 * O Autorizador não tem acesso ao relatório.
 */
export function canViewReport(role: Role | undefined): boolean {
  return role === 'administrador' || role === 'consulta';
}

/** Chave de busca no cadastro: o login Cigam, sem espaços nas pontas e em maiúsculas. */
export function accessLoginKey(login: string): string {
  return login.trim().toUpperCase();
}

/** Monta o usuário da sessão a partir da resposta do Cigam e do papel do cadastro; null se faltar identificação. */
export function userFromCigam(cigamUser: CigamUser, fallbackLogin: string, role: Role): User | null {
  const user: User = {
    id: String(cigamUser.Codigo ?? ''),
    name: String(cigamUser.NomeUsuario ?? ''),
    loginUsuario: String(cigamUser.LoginUsuario ?? fallbackLogin),
    tipoAcesso: String(cigamUser.TipoAcesso ?? ''),
    role,
  };
  return user.id && user.name && user.loginUsuario ? user : null;
}

export function publicUser(user: User): PublicUser {
  return { id: user.id, name: user.name, tipoAcesso: user.tipoAcesso, role: user.role };
}
