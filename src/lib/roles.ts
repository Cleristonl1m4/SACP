import type { UserRole } from './api';

const ROLE_LABELS: Record<UserRole, string> = {
  administrador: 'Administrador',
  autorizador: 'Autorizador',
  consulta: 'Consulta',
};

/** Nome do perfil para exibição; papel desconhecido aparece como Consulta. */
export function roleLabel(role: UserRole): string {
  return ROLE_LABELS[role] ?? 'Consulta';
}

/** Autorizador e Administrador informam o percentual de comissão (o backend revalida). */
export function canAuthorize(role: UserRole): boolean {
  return role === 'autorizador' || role === 'administrador';
}

/** Pesquisa de pedidos e itens: o perfil Consulta só tem o relatório de comissões. */
export function canSearchOrders(role: UserRole): boolean {
  return canAuthorize(role);
}

/** Só o administrador vê a gestão de usuários (o backend revalida em toda chamada). */
export function canManageUsers(role: UserRole): boolean {
  return role === 'administrador';
}
