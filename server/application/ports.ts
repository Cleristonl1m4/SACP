import type {
  AccessRecord,
  AdminProfileRecord,
  AdminUserChanges,
  AdminUserRecord,
  CreateAdminUserInput,
  AuthorizationRow,
  CigamUser,
  CigamUserRecord,
  EligibleItem,
  OrderFilters,
  OrderItemRow,
  OrdersOverview,
  PersonCandidate,
  User,
} from '../domain/types.js';

export interface CigamAuthClient {
  /** null = credenciais inválidas. Lança AppError UPSTREAM/UNAVAILABLE em falha da API. */
  authenticate(username: string, password: string): Promise<CigamUser | null>;
}

/** Acesso somente leitura ao CIGAM. */
export interface CigamRepository {
  listOrders(filters: OrderFilters): Promise<OrdersOverview>;
  listEligibleItems(orderNumber: string): Promise<OrderItemRow[]>;
  findEligibleItems(orderNumber: string, sequences: readonly string[]): Promise<EligibleItem[]>;
}

export interface AuthorizationWrite {
  item: EligibleItem;
  percent: number;
  userId: string;
  userName: string;
}

export interface AuthorizationTx {
  /** Lê (com lock) as autorizações vigentes: sequência -> percentual. */
  findExisting(orderNumber: string, sequences: readonly string[]): Promise<Map<string, number>>;
  save(write: AuthorizationWrite, mode: 'insert' | 'update'): Promise<void>;
}

export interface CommissionReportFilters {
  /** Datas informadas (AAAA-MM-DD, hora de Brasília). */
  from: string;
  to: string;
  /** Limites do período em UTC: [fromUtc, toUtcExclusive). */
  fromUtc: Date;
  toUtcExclusive: Date;
  /** Trecho do código ou do nome ('' = todos). */
  representative: string;
  client: string;
}

/** Autorização vigente (sacp.authorizations) para o relatório de comissões. */
export interface CommissionReportRow {
  order_number: string;
  item_sequence: string;
  order_date: Date | string;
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
  created_at: Date | string;
}

export interface ReptecRepository {
  listAuthorizations(orderNumber: string): Promise<AuthorizationRow[]>;
  /** Itens com comissão lançada no período, no máximo `take` linhas. */
  listCommissionReport(filters: CommissionReportFilters, take: number): Promise<CommissionReportRow[]>;
  /** Commit se `work` resolver; rollback (e relança) se lançar erro. */
  transaction<T>(work: (tx: AuthorizationTx) => Promise<T>): Promise<T>;
}

export interface Session {
  user: User;
  jti: string;
  iat: number;
  exp: number;
}

export interface SessionManager {
  issue(user: User): { cookie: string; session: Session };
  read(cookieHeader: string | undefined): Session | undefined;
  revoke(session: Session): void;
  clearCookie(): string;
}

export interface Logger {
  info(event: string, fields?: Record<string, unknown>): void;
  warn(event: string, fields?: Record<string, unknown>): void;
  error(event: string, fields?: Record<string, unknown>): void;
}

/** Cadastro central de permissões, somente leitura, restrito ao projeto SACP. */
export interface AccessRepository {
  /** null = login não cadastrado no SACP. */
  findByLogin(login: string): Promise<AccessRecord | null>;
}

/**
 * Gestão de usuários do SACP no cadastro central. As regras (quem pode o quê, último
 * administrador, homônimos...) ficam nas procedures do banco; `actor` é sempre o login da sessão.
 * Falhas esperadas viram AppError; qualquer outra falha vira UNAVAILABLE.
 */
export interface AccessAdminRepository {
  listUsers(actor: string): Promise<AdminUserRecord[]>;
  listProfiles(): Promise<AdminProfileRecord[]>;
  searchPeople(actor: string, name: string): Promise<PersonCandidate[]>;
  createUser(actor: string, input: CreateAdminUserInput): Promise<AdminUserRecord>;
  updateUser(actor: string, login: string, changes: AdminUserChanges): Promise<AdminUserRecord>;
}

/** Usuários do Cigam (GEUSUARI), somente leitura e só código, login e nome. */
export interface CigamUserDirectory {
  /** Até 20 usuários cujo login ou nome contém `term`; login exato primeiro. */
  searchUsers(term: string): Promise<CigamUserRecord[]>;
  /** null = login inexistente no Cigam. */
  findUserByLogin(login: string): Promise<CigamUserRecord | null>;
}

export interface AuthDeps {
  cigamAuth: CigamAuthClient;
  access: AccessRepository;
}
