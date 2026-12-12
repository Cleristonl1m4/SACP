import { accessLoginKey } from '../domain/roles.js';
import type {
  AdminProfileRecord,
  AdminUserChanges,
  AdminUserRecord,
  CreateAdminUserInput,
  PersonCandidate,
} from '../domain/types.js';
import { AppError } from './errors.js';
import type { AccessAdminRepository, AccessRepository, CigamUserDirectory } from './ports.js';

export interface AdminDeps {
  accessAdmin: AccessAdminRepository;
  access: AccessRepository;
  cigamUsers: CigamUserDirectory;
}

export type AdminUser = AdminUserRecord & { isSelf: boolean };
export type AdminProfile = AdminProfileRecord & { grantable: boolean };

export interface CigamUserOption {
  code: string;
  login: string;
  name: string;
  registered: boolean;
  validLogin: boolean;
}

export const CIGAM_USER_NOT_FOUND_MESSAGE = 'Login não encontrado no Cigam. Escolha o usuário na busca.';
const SHORT_QUERY_MESSAGE = 'Informe ao menos 2 letras do login ou do nome.';

export const INVALID_DATA_MESSAGE = 'Dados inválidos. Revise as informações.';
export const PERSON_CONFIRMATION_MESSAGE = 'Já existe uma pessoa com esse nome. Confirme se é a mesma pessoa.';
const SHORT_NAME_MESSAGE = 'Informe ao menos 3 letras do nome.';

const LOGIN_PATTERN = /^[A-Za-z0-9._-]{1,100}$/;
const MAX_INT32 = 2_147_483_647;

const invalid = () => new AppError('VALIDATION', INVALID_DATA_MESSAGE);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Login normalizado (trim + maiúsculas); lança 400 se fora do padrão. */
export function parseLogin(value: unknown): string {
  if (typeof value !== 'string') throw invalid();
  const login = value.trim();
  if (!LOGIN_PATTERN.test(login)) throw invalid();
  return accessLoginKey(login);
}

function parseText(value: unknown, min: number, max: number): string {
  if (typeof value !== 'string') throw invalid();
  const text = value.trim();
  if (text.length < min || text.length > max) throw invalid();
  return text;
}

function parseNote(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') throw invalid();
  const note = value.trim();
  if (note.length > 500) throw invalid();
  return note || null;
}

const isSelf = (actor: string, login: string) => accessLoginKey(actor) === accessLoginKey(login);
const withSelf = (actor: string, user: AdminUserRecord): AdminUser => ({ ...user, isSelf: isSelf(actor, user.login) });

export async function listAdminUsers(deps: AdminDeps, actor: string): Promise<AdminUser[]> {
  const users = await deps.accessAdmin.listUsers(actor);
  return users.map((user) => withSelf(actor, user));
}

/** `grantable`: só pode conceder perfil de nível menor ou igual ao do próprio ator (nível lido sem cache). */
export async function listAdminProfiles(deps: AdminDeps, actor: string): Promise<AdminProfile[]> {
  const [profiles, record] = await Promise.all([
    deps.accessAdmin.listProfiles(),
    deps.access.findByLogin(accessLoginKey(actor)),
  ]);
  const level = record?.granted ? record.level : -1;
  return profiles
    .map((profile) => ({ ...profile, grantable: profile.level <= level }))
    .sort((a, b) => a.level - b.level);
}

/** Busca usuários do Cigam para escolher no cadastro, marcando os que já têm login no SACP. */
export async function searchCigamUsers(deps: AdminDeps, actor: string, rawQuery: unknown): Promise<CigamUserOption[]> {
  const query = typeof rawQuery === 'string' ? rawQuery.trim() : '';
  if (query.length < 2 || query.length > 60) throw new AppError('VALIDATION', SHORT_QUERY_MESSAGE);
  const [found, registeredUsers] = await Promise.all([
    deps.cigamUsers.searchUsers(query),
    deps.accessAdmin.listUsers(actor),
  ]);
  const registered = new Set(registeredUsers.map((user) => accessLoginKey(user.login)));
  return found.map((user) => ({
    code: user.code,
    login: user.login,
    name: user.name,
    registered: registered.has(accessLoginKey(user.login)),
    validLogin: LOGIN_PATTERN.test(user.login),
  }));
}

export async function searchAdminPeople(deps: AdminDeps, actor: string, rawName: unknown): Promise<PersonCandidate[]> {
  const name = typeof rawName === 'string' ? rawName.trim() : '';
  if (name.length < 3) throw new AppError('VALIDATION', SHORT_NAME_MESSAGE);
  if (name.length > 200) throw invalid();
  return deps.accessAdmin.searchPeople(actor, name);
}

function parseCreateInput(body: unknown): CreateAdminUserInput {
  if (!isRecord(body)) throw invalid();
  const login = parseLogin(body.login);
  const profile = parseText(body.profile, 1, 30);

  let personId: number | null = null;
  if (body.personId !== undefined && body.personId !== null) {
    const id = body.personId;
    if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0 || id > MAX_INT32) throw invalid();
    personId = id;
  }

  const createNew = body.createNewPerson;
  if (createNew !== undefined && typeof createNew !== 'boolean') throw invalid();
  const createNewPerson = createNew === true;
  // Escolher uma pessoa existente e criar outra ao mesmo tempo é contraditório: recusa (mais restritivo).
  if (personId !== null && createNewPerson) throw invalid();

  let name: string | null = null;
  if (body.name !== undefined && body.name !== null && !(personId !== null && body.name === '')) {
    name = parseText(body.name, 3, 200);
  }
  if (personId === null && name === null) throw invalid();

  return { login, name, profile, personId, createNewPerson, note: parseNote(body.note) };
}

export async function createAdminUser(deps: AdminDeps, actor: string, body: unknown): Promise<AdminUser> {
  const input = parseCreateInput(body);
  // Falha fechada: sem conferir o login no Cigam (inclusive indisponível -> 503), não cadastra.
  const cigamUser = await deps.cigamUsers.findUserByLogin(input.login);
  // Exige o mesmo login (após normalizar): nenhuma equivalência de acento/caractere aprova outro login.
  if (!cigamUser || accessLoginKey(cigamUser.login) !== input.login) {
    throw new AppError('VALIDATION', CIGAM_USER_NOT_FOUND_MESSAGE, undefined, 'CIGAM_USER_NOT_FOUND');
  }
  try {
    return withSelf(actor, await deps.accessAdmin.createUser(actor, input));
  } catch (error) {
    if (error instanceof AppError && error.publicCode === 'PERSON_CONFIRMATION_REQUIRED' && input.name) {
      const candidates = await deps.accessAdmin.searchPeople(actor, input.name);
      throw new AppError('CONFLICT', PERSON_CONFIRMATION_MESSAGE, { candidates }, 'PERSON_CONFIRMATION_REQUIRED');
    }
    throw error;
  }
}

function parseChanges(body: unknown): AdminUserChanges {
  if (!isRecord(body)) throw invalid();
  const changes: AdminUserChanges = {};
  if (body.profile !== undefined) changes.profile = parseText(body.profile, 1, 30);
  if (body.active !== undefined) {
    if (typeof body.active !== 'boolean') throw invalid();
    changes.active = body.active;
  }
  if (changes.profile === undefined && changes.active === undefined) throw invalid();
  const note = parseNote(body.note);
  if (note !== null) changes.note = note;
  return changes;
}

export async function updateAdminUser(deps: AdminDeps, actor: string, rawLogin: unknown, body: unknown): Promise<AdminUser> {
  const login = parseLogin(rawLogin);
  const changes = parseChanges(body);
  return withSelf(actor, await deps.accessAdmin.updateUser(actor, login, changes));
}
