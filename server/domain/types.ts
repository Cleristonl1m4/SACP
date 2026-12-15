export type Role = 'administrador' | 'autorizador' | 'consulta';

export interface User {
  id: string;
  name: string;
  loginUsuario: string;
  tipoAcesso: string;
  role: Role;
}

export interface PublicUser {
  id: string;
  name: string;
  tipoAcesso: string;
  role: Role;
}

/** Registro de usuário devolvido pela API de login do Cigam (formato externo, não confiável). */
export type CigamUser = Record<string, unknown>;

/** Registro do usuário no cadastro central de permissões (visão dbo.ACESSO_vw_SACP). */
export interface AccessRecord {
  /** Login do usuário no SACP (login Cigam). */
  login: string;
  name: string;
  /** Perfil como gravado no cadastro (ex.: 'Administrador'). */
  profile: string;
  level: number;
  /** true somente se pessoa, usuário, perfil e projeto estiverem ativos. */
  granted: boolean;
  /** Última mudança no acesso (epoch ms, UTC), de AcessoAlteradoEm; null se desconhecida. */
  changedAt: number | null;
}

/** Usuário do SACP como devolvido pelas procedures de gestão (datas em ISO 8601). */
export interface AdminUserRecord {
  login: string;
  name: string;
  personId: number;
  profile: string;
  level: number;
  /** Usuário ativo no projeto. */
  active: boolean;
  personActive: boolean;
  /** Acesso efetivamente liberado (pessoa, usuário, perfil e projeto ativos). */
  granted: boolean;
  note: string | null;
  createdBy: string;
  createdAt: string;
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface AdminProfileRecord {
  name: string;
  level: number;
  description: string | null;
}

export interface PersonCandidate {
  personId: number;
  name: string;
  active: boolean;
  loginInProject: string | null;
  projects: string[];
}

export interface CreateAdminUserInput {
  login: string;
  name: string | null;
  profile: string;
  personId: number | null;
  createNewPerson: boolean;
  note: string | null;
}

export interface AdminUserChanges {
  profile?: string;
  active?: boolean;
  note?: string | null;
}

/** Usuário do Cigam (GEUSUARI): somente código, login e nome. Nunca senha. */
export interface CigamUserRecord {
  code: string;
  /** Login em maiúsculas, sem espaços nas pontas. */
  login: string;
  name: string;
}

export interface OrderFilters {
  number: string;
  representative: string;
  client: string;
  /** Busca pelo número completo (igualdade), sem trecho: usada para o Autorizador (RN-028). */
  exactNumber?: boolean;
  /** Período escolhido (AAAA-MM-DD, já validado); ausente = semana atual. Ignorado na busca por número. */
  period?: { from: string; to: string };
}

/** Item de pedido elegível, como consultado no CIGAM para listagem (nomes de coluna preservados no JSON). */
export interface OrderItemRow {
  order_id: string;
  line_number: string;
  material_code: string;
  description: string;
  specification: string;
  quantity: number;
  unit_price: number;
  total: number;
  representative_code: string;
  representative_name: string;
}

/** Item elegível revalidado no CIGAM, com os dados necessários para gravar a autorização. */
export interface EligibleItem {
  order_number: string;
  item_sequence: string;
  customer_code: string;
  customer_name: string;
  representative_code: string;
  representative_name: string;
  order_date: Date;
  order_total: number;
  material_code: string;
  material_description: string;
  specification: string;
  quantity: number;
  unit_price: number;
  item_total: number;
}

export interface AuthorizationRow {
  id: number | string;
  order_number: string;
  item_sequence: string;
  representative_code: string;
  representative_name: string;
  authorized_percentage: number;
  responsible_user_id: string;
  responsible_name: string;
  created_at: Date;
}

export interface OrdersOverview {
  orders: unknown[];
  /** true quando a busca foi por número de pedido: vale para qualquer data. */
  allDates: boolean;
  /** true quando há mais pedidos que o limite (só os mais recentes vieram). */
  limited: boolean;
  weekStart: string;
  today: string;
  /** Período efetivo da lista (AAAA-MM-DD): o escolhido ou a semana atual. Sem sentido quando allDates. */
  from: string;
  to: string;
}
