import { AppError } from '../application/errors.js';
import type { AuthorizationSnapshot } from '../domain/followup.js';
import type {
  AccessAdminRepository,
  AccessRepository,
  AuthorizationEventWrite,
  AuthorizationTx,
  AuthorizationWrite,
  CigamAuthClient,
  CigamRepository,
  CigamUserDirectory,
  CommissionReportFilters,
  CommissionReportRow,
  Logger,
  ReptecRepository,
} from '../application/ports.js';
import type {
  AccessRecord,
  AdminProfileRecord,
  AdminUserRecord,
  AuthorizationRow,
  CigamUser,
  CigamUserRecord,
  EligibleItem,
  OrderItemRow,
  PersonCandidate,
} from '../domain/types.js';

/** Cadastro de acesso padrão dos testes: chave = login Cigam em maiúsculas. */
export const defaultAccess: Record<string, Pick<AccessRecord, 'profile' | 'granted'>> = {
  ANA: { profile: 'Autorizador', granted: true },
  BOB: { profile: 'Consulta', granted: true },
};

/** Perfis padrão do SACP nos fakes (nível crescente). */
export const defaultProfiles: AdminProfileRecord[] = [
  { name: 'Consulta', level: 1, description: 'Consulta pedidos e autorizações.' },
  { name: 'Autorizador', level: 2, description: 'Registra autorizações de comissão.' },
  { name: 'Administrador', level: 3, description: 'Gerencia usuários do SACP.' },
];

export type FakeAccessEntry = Pick<AccessRecord, 'profile' | 'granted'> & { level?: number; changedAt?: number | null };

const levelOf = (profile: string) => defaultProfiles.find((p) => p.name === profile)?.level ?? 0;

/**
 * Cadastro central de permissões em memória; `records` pode ser alterado no meio do teste.
 * O nível vem de `level` ou, se ausente, do perfil (Consulta 1, Autorizador 2, Administrador 3).
 */
export function fakeAccessRepo(
  records: Record<string, FakeAccessEntry> = { ...defaultAccess },
): AccessRepository & { records: typeof records; lookups: string[] } {
  const repo = {
    records,
    lookups: [] as string[],
    async findByLogin(login: string): Promise<AccessRecord | null> {
      repo.lookups.push(login);
      const entry = repo.records[login];
      return entry ? { login, name: login, level: levelOf(entry.profile), changedAt: null, ...entry } : null;
    },
  };
  return repo;
}

export const silentLogger: Logger = { info() {}, warn() {}, error() {} };

export function fakeCigamAuth(
  users: Record<string, { password: string; user: CigamUser }>,
  delayMs = 0,
): CigamAuthClient & { calls: number } {
  const client = {
    calls: 0,
    async authenticate(username: string, password: string) {
      client.calls += 1;
      if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
      const entry = users[username];
      return entry && entry.password === password ? entry.user : null;
    },
  };
  return client;
}

export const authorizerUser: CigamUser = { Codigo: 7, NomeUsuario: 'Ana', LoginUsuario: 'ana', TipoAcesso: 'Ambos' };
export const viewerUser: CigamUser = { Codigo: 8, NomeUsuario: 'Bob', LoginUsuario: 'bob', TipoAcesso: 'Ambos' };

export function eligibleItem(sequence: string, order = '100'): EligibleItem {
  return {
    order_number: order,
    item_sequence: sequence,
    customer_code: '1',
    customer_name: 'Cliente',
    representative_code: '2',
    representative_name: 'Rep',
    order_date: new Date('2026-01-05'),
    order_total: 10,
    material_code: 'M',
    material_description: 'Mat',
    specification: 'E',
    quantity: 1,
    unit_price: 10,
    item_total: 10,
  };
}

export function fakeCigamRepo(items: EligibleItem[] = []): CigamRepository {
  return {
    async listOrders(filters) {
      return { orders: [], allDates: filters.number !== '', limited: false, weekStart: '2026-01-05', today: '2026-01-07', from: filters.period?.from ?? '2026-01-05', to: filters.period?.to ?? '2026-01-07' };
    },
    async listEligibleItems(orderNumber) {
      return items.filter((i) => i.order_number === orderNumber).map((i): OrderItemRow => ({
        order_id: i.order_number,
        line_number: i.item_sequence,
        material_code: i.material_code,
        description: i.material_description,
        specification: i.specification,
        quantity: i.quantity,
        unit_price: i.unit_price,
        total: i.item_total,
        representative_code: i.representative_code,
        representative_name: i.representative_name,
      }));
    },
    async findEligibleItems(orderNumber, sequences) {
      return items.filter((i) => i.order_number === orderNumber && sequences.includes(i.item_sequence));
    },
  };
}

/** Linha de relatório de exemplo (autorizada em 10/12/2026 15:30 UTC = 12:30 em Brasília). */
export function reportRow(overrides: Partial<CommissionReportRow> = {}): CommissionReportRow {
  return {
    order_number: '347455',
    item_sequence: '1',
    order_date: new Date('2026-12-08T00:00:00Z'),
    customer_code: '55',
    customer_name: 'Cliente Demo Ltda',
    representative_code: 'R1',
    representative_name: 'Representante Demo',
    material_code: '0012345',
    specification: 'AZUL ',
    material_description: 'Material Demo',
    quantity: 2,
    item_total: 150.5,
    authorized_percentage: 2.5,
    responsible_name: 'Ana',
    created_at: new Date('2026-12-10T15:30:00Z'),
    ...overrides,
  };
}

export function fakeReptecRepo(initial: Record<string, number> = {}, reportRows: CommissionReportRow[] = []) {
  const store = new Map<string, number>(Object.entries(initial));
  const repo: ReptecRepository & {
    store: Map<string, number>;
    rollbacks: number;
    commits: number;
    reportRows: CommissionReportRow[];
    reportCalls: { filters: CommissionReportFilters; take: number }[];
    /** Histórico gravado por recordEvent (com o hash do token e o link da fila). */
    events: { event: AuthorizationEventWrite; snapshot: AuthorizationSnapshot; revoked: boolean }[];
  } = {
    store,
    rollbacks: 0,
    commits: 0,
    reportRows,
    reportCalls: [],
    events: [],
    async findPublicView(tokenHash) {
      const index = repo.events.findIndex((entry) => !entry.revoked && entry.event.tokenHash.equals(tokenHash));
      if (index < 0) return null;
      const { snapshot } = repo.events[index];
      const next = repo.events.slice(index + 1)
        .find((e) => e.snapshot.orderNumber === snapshot.orderNumber && e.snapshot.itemSequence === snapshot.itemSequence);
      return { snapshot, supersededAt: next ? next.snapshot.confirmedAt : null };
    },
    async listAuthorizations() {
      return [] as AuthorizationRow[];
    },
    async listCommissionReport(filters, take) {
      repo.reportCalls.push({ filters, take });
      return repo.reportRows
        .filter((row) => {
          const at = new Date(row.created_at).getTime();
          return at >= filters.fromUtc.getTime() && at < filters.toUtcExclusive.getTime() && row.authorized_percentage > 0;
        })
        .slice(0, take);
    },
    async transaction(work) {
      const snapshot = new Map(store);
      const eventCount = repo.events.length;
      const tx: AuthorizationTx = {
        async findExisting(_order, sequences) {
          return new Map(sequences.filter((s) => store.has(s)).map((s) => [s, store.get(s) as number]));
        },
        async save(write: AuthorizationWrite) {
          store.set(write.item.item_sequence, write.percent);
        },
        async recordEvent(event) {
          const { item } = event.write;
          repo.events.push({
            event,
            revoked: false,
            snapshot: {
              orderNumber: item.order_number,
              itemSequence: item.item_sequence,
              orderDate: item.order_date,
              customerCode: item.customer_code,
              customerName: item.customer_name,
              representativeCode: item.representative_code,
              representativeName: item.representative_name,
              materialCode: item.material_code,
              specification: item.specification,
              materialDescription: item.material_description,
              quantity: item.quantity,
              itemTotal: item.item_total,
              percent: event.write.percent,
              previousPercent: event.previousPercent,
              responsibleUserId: event.write.userId,
              responsibleName: event.write.userName,
              confirmedAt: new Date(Date.UTC(2026, 11, 14, 15, 18, 12) + repo.events.length * 60_000),
            },
          });
        },
      };
      try {
        const result = await work(tx);
        repo.commits += 1;
        return result;
      } catch (error) {
        store.clear();
        snapshot.forEach((v, k) => store.set(k, v));
        repo.events.length = eventCount;
        repo.rollbacks += 1;
        throw error;
      }
    },
  };
  return repo;
}

export const adminUser: CigamUser = { Codigo: 9, NomeUsuario: 'Carla', LoginUsuario: 'carla', TipoAcesso: 'Ambos' };

export interface FakeAdminUserSeed {
  login: string;
  name?: string;
  profile: string;
  active?: boolean;
  personActive?: boolean;
  personId?: number;
  note?: string | null;
}

export interface FakeAdminPersonSeed {
  personId?: number;
  name: string;
  active?: boolean;
  /** Outros projetos em que a pessoa já tem login (além do SACP, que é calculado). */
  projects?: string[];
}

export interface FakeAccessAdminOptions {
  /** Usuários do SACP. Se omitido, são derivados de `access.records` (nome = login). */
  users?: FakeAdminUserSeed[];
  profiles?: AdminProfileRecord[];
  /** Pessoas sem login no SACP (ou de outros projetos); as dos `users` são criadas sozinhas. */
  people?: FakeAdminPersonSeed[];
  /** Se informado, o fake mantém `access.records` em sincronia (login, perfil, nível e acesso liberado). */
  access?: ReturnType<typeof fakeAccessRepo>;
  now?: () => Date;
}

const loginPattern = /^[A-Z0-9._-]+$/;
const fold = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
const err = (code: ConstructorParameters<typeof AppError>[0], message: string, publicCode?: string) =>
  new AppError(code, message, undefined, publicCode);

/**
 * Fake em memória do AccessAdminRepository: reproduz as regras das procedures ACESSO_sp_* e lança
 * os mesmos AppError do repositório real (mensagens e códigos do contrato).
 * Semear: `fakeAccessAdminRepo({ users: [{ login: 'CARLA', profile: 'Administrador' }], people: [{ name: 'Fulano' }], access })`.
 */
export function fakeAccessAdminRepo(options: FakeAccessAdminOptions = {}): AccessAdminRepository & {
  users: Map<string, AdminUserRecord>;
  people: Map<number, { personId: number; name: string; active: boolean; projects: string[] }>;
  profiles: AdminProfileRecord[];
} {
  const profiles = (options.profiles ?? defaultProfiles).map((p) => ({ ...p }));
  const now = options.now ?? (() => new Date());
  const users = new Map<string, AdminUserRecord>();
  const people = new Map<number, { personId: number; name: string; active: boolean; projects: string[] }>();
  let nextPersonId = 1;

  const newPerson = (name: string, active = true, projects: string[] = [], id?: number) => {
    const personId = id ?? nextPersonId;
    nextPersonId = Math.max(nextPersonId, personId + 1);
    people.set(personId, { personId, name, active, projects });
    return personId;
  };
  const profileByName = (name: string) => profiles.find((p) => fold(p.name) === fold(name));
  const maxLevel = () => Math.max(0, ...profiles.map((p) => p.level));

  const sync = (user: AdminUserRecord, touch: boolean) => {
    if (options.access) {
      const changedAt = touch ? now().getTime() : options.access.records[user.login]?.changedAt ?? null;
      options.access.records[user.login] = { profile: user.profile, level: user.level, granted: user.granted, changedAt };
    }
  };
  const recompute = (user: AdminUserRecord, touch = true) => {
    const person = people.get(user.personId);
    user.personActive = person?.active ?? false;
    user.granted = user.active && user.personActive;
    sync(user, touch);
  };

  const seedUsers: FakeAdminUserSeed[] = options.users ?? Object.entries(options.access?.records ?? {})
    .map(([login, entry]) => ({ login, profile: entry.profile, active: entry.granted }));
  for (const seed of seedUsers) {
    const profile = profileByName(seed.profile) ?? { name: seed.profile, level: 0, description: null };
    const login = seed.login.trim().toUpperCase();
    const personId = seed.personId ?? newPerson(seed.name ?? login, seed.personActive ?? true);
    if (seed.personId !== undefined && !people.has(personId)) newPerson(seed.name ?? login, seed.personActive ?? true, [], personId);
    const user: AdminUserRecord = {
      login,
      name: people.get(personId)!.name,
      personId,
      profile: profile.name,
      level: profile.level,
      active: seed.active ?? true,
      personActive: true,
      granted: true,
      note: seed.note ?? null,
      createdBy: 'MIGRACAO',
      createdAt: now().toISOString(),
      updatedBy: null,
      updatedAt: null,
    };
    users.set(login, user);
    recompute(user, false);
  }
  for (const seed of options.people ?? []) newPerson(seed.name, seed.active ?? true, seed.projects ?? [], seed.personId);

  /** Nível do ator se ele for administrador ativo (nível máximo); senão 52005. */
  const requireAdmin = (actor: string): number => {
    const me = users.get(actor.trim().toUpperCase());
    const level = maxLevel();
    if (!me || !me.active || !me.personActive || !profileByName(me.profile) || me.level < level) {
      throw err('FORBIDDEN', 'Apenas administradores do SACP podem gerenciar usuários.');
    }
    return me.level;
  };
  const candidate = (person: { personId: number; name: string; active: boolean; projects: string[] }): PersonCandidate => {
    const login = [...users.values()].find((u) => u.personId === person.personId)?.login ?? null;
    const projects = [...new Set([...(login ? ['SACP'] : []), ...person.projects])].sort();
    return { personId: person.personId, name: person.name, active: person.active, loginInProject: login, projects };
  };
  const copy = (user: AdminUserRecord): AdminUserRecord => ({ ...user });

  return {
    users,
    people,
    profiles,

    async listUsers(actor) {
      requireAdmin(actor);
      return [...users.values()]
        .sort((a, b) => a.name.localeCompare(b.name) || a.login.localeCompare(b.login))
        .map(copy);
    },

    async listProfiles() {
      return profiles.map((p) => ({ ...p })).sort((a, b) => a.level - b.level);
    },

    async searchPeople(actor, name) {
      requireAdmin(actor);
      const term = fold(name);
      if (term.length < 3) throw err('VALIDATION', 'Informe ao menos 3 letras do nome.');
      return [...people.values()]
        .filter((p) => p.active && fold(p.name).includes(term))
        .sort((a, b) => Number(fold(b.name) === term) - Number(fold(a.name) === term)
          || a.name.localeCompare(b.name) || a.personId - b.personId)
        .slice(0, 20)
        .map(candidate);
    },

    async createUser(actor, input) {
      const login = input.login.trim().toUpperCase();
      const name = (input.name ?? '').trim().toUpperCase();
      if (!login || !loginPattern.test(login)) {
        throw err('VALIDATION', 'Login inválido: use letras, números, ponto, hífen ou sublinhado.');
      }
      if (input.personId === null && name.length < 3) throw err('VALIDATION', 'Informe o nome completo.');
      const actorLevel = requireAdmin(actor);
      const profile = profileByName(input.profile);
      if (!profile) throw err('VALIDATION', 'Perfil inexistente ou inativo.', 'INVALID_PROFILE');
      if (profile.level > actorLevel) {
        throw err('FORBIDDEN', 'Você só pode conceder perfis de nível igual ou menor que o seu.', 'LEVEL_NOT_ALLOWED');
      }
      if (users.has(login)) throw err('CONFLICT', 'Este login já está cadastrado no SACP.', 'LOGIN_EXISTS');

      let personId = input.personId;
      if (personId !== null) {
        const person = people.get(personId);
        if (!person || !person.active) throw err('VALIDATION', 'Pessoa inexistente ou inativa.', 'INVALID_PERSON');
        if ([...users.values()].some((u) => u.personId === personId)) {
          throw err('CONFLICT', 'Esta pessoa já tem um login no SACP.', 'PERSON_ALREADY_IN_PROJECT');
        }
      } else {
        if (!input.createNewPerson && [...people.values()].some((p) => fold(p.name) === fold(name))) {
          throw err('CONFLICT', 'Já existe uma pessoa com esse nome. Confirme se é a mesma pessoa.', 'PERSON_CONFIRMATION_REQUIRED');
        }
        personId = newPerson(name);
      }
      const user: AdminUserRecord = {
        login,
        name: people.get(personId)!.name,
        personId,
        profile: profile.name,
        level: profile.level,
        active: true,
        personActive: true,
        granted: true,
        note: input.note?.trim() || null,
        createdBy: actor.trim().toUpperCase(),
        createdAt: now().toISOString(),
        updatedBy: null,
        updatedAt: null,
      };
      users.set(login, user);
      recompute(user);
      return copy(user);
    },

    async updateUser(actor, rawLogin, changes) {
      const login = rawLogin.trim().toUpperCase();
      if (changes.profile === undefined && changes.active === undefined) {
        throw err('VALIDATION', 'Informe o novo perfil ou a situação.');
      }
      if (login === actor.trim().toUpperCase()) {
        throw err('FORBIDDEN', 'Você não pode alterar o seu próprio acesso.', 'SELF_CHANGE_NOT_ALLOWED');
      }
      const actorLevel = requireAdmin(actor);
      const user = users.get(login);
      if (!user) throw err('NOT_FOUND', 'Usuário não encontrado no SACP.', 'USER_NOT_FOUND');
      if (user.level > actorLevel) {
        throw err('FORBIDDEN', 'Você não pode alterar um usuário de nível maior que o seu.', 'LEVEL_NOT_ALLOWED');
      }
      let profile = { name: user.profile, level: user.level };
      if (changes.profile !== undefined) {
        const found = profileByName(changes.profile);
        if (!found) throw err('VALIDATION', 'Perfil inexistente ou inativo.', 'INVALID_PROFILE');
        if (found.level > actorLevel) {
          throw err('FORBIDDEN', 'Você só pode conceder perfis de nível igual ou menor que o seu.', 'LEVEL_NOT_ALLOWED');
        }
        profile = found;
      }
      const active = changes.active ?? user.active;
      if (profile.name === user.profile && active === user.active) {
        throw err('CONFLICT', 'O usuário já está com esse perfil e situação.', 'NO_CHANGE');
      }
      const max = maxLevel();
      const losesAdmin = user.level === max && user.active && (profile.level < max || !active);
      const otherAdmin = [...users.values()].some((u) => u.login !== login && u.level === max && u.active && u.personActive);
      if (losesAdmin && !otherAdmin) {
        throw err('CONFLICT', 'O SACP precisa de pelo menos um administrador ativo.', 'LAST_ADMIN');
      }
      user.profile = profile.name;
      user.level = profile.level;
      user.active = active;
      user.note = changes.note?.trim() || user.note;
      user.updatedBy = actor.trim().toUpperCase();
      user.updatedAt = now().toISOString();
      recompute(user);
      return copy(user);
    },
  };
}

export interface FakeCigamUserSeed {
  login: string;
  name?: string;
  code?: string;
}

/**
 * Diretório fake de usuários do Cigam (GEUSUARI). Semear: `fakeCigamUserDirectory([{ login: 'carla', name: 'Carla Dias' }, 'ana'])`
 * (texto = só o login; código sequencial e nome = login). Expõe `.users` para inclusão no meio do teste.
 * Busca: login ou nome contém o termo (sem caixa/acento), login exato primeiro, máx. 20.
 */
export function fakeCigamUserDirectory(
  seed: Array<FakeCigamUserSeed | string> = [],
): CigamUserDirectory & { users: CigamUserRecord[] } {
  const users: CigamUserRecord[] = [];
  const add = (item: FakeCigamUserSeed | string) => {
    const entry = typeof item === 'string' ? { login: item } : item;
    const login = entry.login.trim().toUpperCase();
    users.push({ code: entry.code ?? String(users.length + 1).padStart(3, '0'), login, name: entry.name ?? login });
  };
  seed.forEach(add);
  const fold = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  return {
    users,
    async searchUsers(term) {
      const needle = fold(term.trim());
      return users
        .filter((u) => fold(u.login).includes(needle) || fold(u.name).includes(needle))
        .sort((a, b) => Number(fold(b.login) === needle) - Number(fold(a.login) === needle) || a.name.localeCompare(b.name))
        .slice(0, 20)
        .map((u) => ({ ...u }));
    },
    async findUserByLogin(login) {
      const found = users.find((u) => u.login === login.trim().toUpperCase());
      return found ? { ...found } : null;
    },
  };
}
