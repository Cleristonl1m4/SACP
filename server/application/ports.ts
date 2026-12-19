import type { AuthorizationSnapshot } from '../domain/followup.js';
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
  /**
   * Registra a confirmação no histórico (cópia imutável da linha, com o hash do token do link
   * público) e enfileira o acompanhamento no Cigam com o endereço completo (`link`).
   * Só é chamado com o acompanhamento ligado (ERP_FOLLOWUP_ENABLED).
   */
  recordEvent(event: AuthorizationEventWrite): Promise<void>;
}

export interface AuthorizationEventWrite {
  write: AuthorizationWrite;
  previousPercent: number | null;
  /** SHA-256 do token do link (o token nunca é gravado sozinho). */
  tokenHash: Buffer;
  /** Endereço completo do link, guardado na fila só até o envio ao Cigam. */
  link: string;
}

/** Acompanhamento pendente, já com a cópia da linha confirmada. */
export interface PendingFollowup {
  eventId: string;
  attempts: number;
  link: string;
  snapshot: AuthorizationSnapshot;
}

/** Fila de envio ao Cigam (sacp.erp_followups). */
export interface FollowupQueue {
  /**
   * Reserva até `limit` acompanhamentos vencidos por `leaseMs` (outra instância não os pega
   * enquanto a reserva valer) e incrementa as tentativas.
   */
  claimDue(limit: number, leaseMs: number): Promise<PendingFollowup[]>;
  /** Enviado: guarda a data e apaga o link da fila. */
  markSent(eventId: string): Promise<void>;
  /** Nova tentativa em `nextAttemptAt`; `errorCode` é só o código, nunca a mensagem do driver. */
  markRetry(eventId: string, nextAttemptAt: Date, errorCode: string): Promise<void>;
  /**
   * Desiste (dado inválido ou tentativas esgotadas): fica para análise manual.
   * `clearLink`: apaga o link da fila (dado que nunca caberá no Cigam, não há reenvio).
   */
  markFailed(eventId: string, errorCode: string, options?: { clearLink?: boolean }): Promise<void>;
}

/** Registro a gravar em dbo.GEACOMP (já validado e formatado). */
export interface GeacompRecord {
  customerCode: string;
  orderNumber: string;
  itemSequence: number;
  userCode: string;
  /** Data (meia-noite, Brasília) e hora HHMMSS do acompanhamento. */
  date: string;
  time: string;
  subject: string;
  history: string;
  link: string;
}

/** Gravação no Cigam: insere só se ainda não existir acompanhamento do item com o mesmo link. */
export interface CigamFollowupWriter {
  write(record: GeacompRecord): Promise<'inserted' | 'already_exists'>;
}

/** Linha autorizada exibida na página pública do link (sem login). */
export interface PublicCommissionView extends Omit<AuthorizationSnapshot, 'responsibleUserId' | 'confirmedAt' | 'orderDate'> {
  orderDate: string;
  confirmedAt: string;
  /** Data da confirmação seguinte do mesmo item (comissão substituída depois deste link); null se é a vigente. */
  supersededAt: string | null;
}

/** Linha do link público: a cópia confirmada e, se houver, quando foi substituída. */
export interface PublicLinkRecord {
  snapshot: AuthorizationSnapshot;
  supersededAt: Date | null;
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
  /** Linha do link público pelo hash do token; null se não existir ou estiver revogado. */
  findPublicView(tokenHash: Buffer): Promise<PublicLinkRecord | null>;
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
