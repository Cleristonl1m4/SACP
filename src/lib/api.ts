import type { Order, OrderItemWithAuthorizations } from '@/lib/types';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly payload: Record<string, unknown>,
  ) {
    super(message);
  }
}

/** `message`: motivo informado pelo servidor (ex.: acesso revogado); ausente = sessão expirada. */
type UnauthorizedHandler = (message?: string) => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

/** Registra o callback chamado quando uma chamada autenticada recebe 401. */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

const FALLBACK_MESSAGES: Record<number, string> = {
  400: 'Dados inválidos. Revise as informações e tente novamente.',
  429: 'Muitas tentativas. Aguarde um instante e tente novamente.',
  503: 'Serviço temporariamente indisponível. Tente novamente em instantes.',
};

async function request<T>(
  path: string,
  init?: RequestInit,
  options: { skipUnauthorizedHandler?: boolean } = {},
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw failure(response, body, options);
  return body as T;
}

function failure(
  response: Response,
  body: Record<string, unknown>,
  options: { skipUnauthorizedHandler?: boolean },
): ApiError {
  // Só a sessão ausente/expirada leva ao login; outros 401 (ex.: senha de
  // confirmação inválida) são exibidos por quem chamou.
  if (response.status === 401 && body.code === 'SESSION_REQUIRED' && !options.skipUnauthorizedHandler) {
    const revoked =
      (body.reason === 'ACCESS_REVOKED' || body.reason === 'ACCESS_CHANGED') &&
      typeof body.error === 'string';
    unauthorizedHandler?.(revoked ? (body.error as string) : undefined);
  }
  return new ApiError(
    (typeof body.error === 'string' && body.error) ||
      FALLBACK_MESSAGES[response.status] ||
      'Não foi possível concluir a operação.',
    response.status,
    body,
  );
}

/** Baixa um arquivo autenticado; erros seguem o mesmo tratamento das chamadas JSON. */
async function requestFile(path: string): Promise<{ blob: Blob; fileName: string | null }> {
  const response = await fetch(`/api${path}`, { credentials: 'same-origin' });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw failure(response, body, {});
  }
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const fileName = /filename="([^"]+)"/.exec(disposition)?.[1] ?? null;
  return { blob: await response.blob(), fileName };
}

export type UserRole = 'administrador' | 'autorizador' | 'consulta';

export interface UserData {
  id: string;
  name: string;
  tipoAcesso: string;
  role: UserRole;
}

export interface AuthCredentials {
  NomeUsuario: string;
  Senha: string;
}

export interface OrderFilters {
  number: string;
  representative: string;
  client: string;
  /** Período (AAAA-MM-DD); vazios = semana atual. Ignorado quando há número. */
  from: string;
  to: string;
}

export interface OrdersDashboard {
  orders: Order[];
  /** true quando a busca foi por número de pedido (qualquer data). */
  allDates: boolean;
  /** true quando a busca por número trouxe só os pedidos mais recentes (há mais). */
  limited: boolean;
  weekStart: string;
  today: string;
  /** Período efetivo da lista (AAAA-MM-DD). */
  from: string;
  to: string;
}

export interface ReportFilters {
  /** AAAA-MM-DD (data da autorização, hora de Brasília). */
  from: string;
  to: string;
  representative: string;
  client: string;
}

export interface CommissionReportRow {
  order_number: string;
  item_sequence: string;
  order_date: string;
  customer_code: string;
  customer_name: string;
  representative_code: string;
  representative_name: string;
  material_code: string;
  specification: string | null;
  material_description: string;
  quantity: number;
  item_total: number;
  authorized_percentage: number;
  responsible_name: string;
  /** ISO em UTC. */
  authorized_at: string;
}

export interface CommissionReport {
  rows: CommissionReportRow[];
  /** true quando o período passou do limite de linhas (só as primeiras vieram). */
  limited: boolean;
  from: string;
  to: string;
}

function reportQuery(filters: ReportFilters): string {
  const params = new URLSearchParams({ from: filters.from, to: filters.to });
  if (filters.representative.trim()) params.set('representative', filters.representative.trim());
  if (filters.client.trim()) params.set('client', filters.client.trim());
  return params.toString();
}

export const reportApi = {
  commissions: (filters: ReportFilters) =>
    request<CommissionReport>(`/reports/commissions?${reportQuery(filters)}`),
  exportCommissions: (filters: ReportFilters) =>
    requestFile(`/reports/commissions.xlsx?${reportQuery(filters)}`),
};

export const api = {
  login: (credentials: AuthCredentials) =>
    request<{ user: UserData }>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify(credentials) },
      { skipUnauthorizedHandler: true },
    ),
  currentUser: () =>
    request<{ user: UserData }>('/auth/me', undefined, { skipUnauthorizedHandler: true }),
  logout: () =>
    request<{ success: boolean }>('/auth/logout', { method: 'POST' }, { skipUnauthorizedHandler: true }),
  searchOrders: (filters: OrderFilters) => {
    const params = new URLSearchParams();
    if (filters.number.trim()) params.set('number', filters.number.trim());
    if (filters.representative.trim()) params.set('representative', filters.representative.trim());
    if (filters.client.trim()) params.set('client', filters.client.trim());
    if (!filters.number.trim() && filters.from && filters.to) {
      params.set('from', filters.from);
      params.set('to', filters.to);
    }
    return request<OrdersDashboard>(`/orders?${params.toString()}`);
  },
  orderItems: (orderId: string) =>
    request<OrderItemWithAuthorizations[]>(
      `/orders/${encodeURIComponent(orderId)}/items`,
    ),
  authorize: (
    entries: { orderNumber: string; lineSequence: string; percent: number }[],
    confirmationPassword: string,
    confirmReplacement = false,
  ) =>
    request<{ created: number; replaced: number }>('/authorizations', {
      method: 'POST',
      body: JSON.stringify({ entries, confirmationPassword, confirmReplacement }),
    }),
};

export interface AdminUser {
  login: string;
  name: string;
  personId: number;
  profile: string;
  level: number;
  active: boolean;
  personActive: boolean;
  granted: boolean;
  note: string | null;
  createdBy: string;
  createdAt: string;
  updatedBy: string | null;
  updatedAt: string | null;
  /** O próprio usuário da sessão: não pode alterar o seu acesso. */
  isSelf: boolean;
}

export interface AdminProfile {
  name: string;
  level: number;
  description: string | null;
  /** O administrador logado pode conceder este perfil. */
  grantable: boolean;
}

export interface PersonCandidate {
  personId: number;
  name: string;
  active: boolean;
  loginInProject: string | null;
  projects: string[];
}

export interface CigamUserOption {
  /** Cd_usuario do Cigam. */
  code: string;
  login: string;
  name: string;
  /** Já tem login no SACP. */
  registered: boolean;
  /** Login no padrão aceito pelo SACP; fora do padrão não pode ser cadastrado. */
  validLogin: boolean;
}

export interface CreateUserBody {
  login: string;
  name?: string;
  profile: string;
  personId?: number | null;
  createNewPerson?: boolean;
  note?: string | null;
}

export interface UpdateUserBody {
  profile?: string;
  active?: boolean;
  note?: string | null;
}

export const adminApi = {
  listUsers: () => request<{ users: AdminUser[] }>('/admin/users'),
  listProfiles: () => request<{ profiles: AdminProfile[] }>('/admin/profiles'),
  searchCigamUsers: (q: string) =>
    request<{ users: CigamUserOption[] }>(`/admin/cigam-users?q=${encodeURIComponent(q)}`),
  searchPeople: (name: string) =>
    request<{ people: PersonCandidate[] }>(`/admin/people?name=${encodeURIComponent(name)}`),
  createUser: (body: CreateUserBody) =>
    request<{ user: AdminUser }>('/admin/users', { method: 'POST', body: JSON.stringify(body) }),
  updateUser: (login: string, body: UpdateUserBody) =>
    request<{ user: AdminUser }>(`/admin/users/${encodeURIComponent(login)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
};

/** Candidatos devolvidos no 409 PERSON_CONFIRMATION_REQUIRED (vazio se ausentes). */
export function personCandidatesFrom(error: unknown): PersonCandidate[] {
  if (!(error instanceof ApiError) || error.payload.code !== 'PERSON_CONFIRMATION_REQUIRED') return [];
  const list = error.payload.candidates;
  return Array.isArray(list) ? (list as PersonCandidate[]) : [];
}
