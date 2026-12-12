import sql from 'mssql';
import { AppError, type AppErrorCode } from '../application/errors.js';
import type { AccessAdminRepository } from '../application/ports.js';
import type { AdminProfileRecord, AdminUserRecord, PersonCandidate } from '../domain/types.js';
import { errorNumber, withDeadlockRetry } from './retry.js';

const PROJECT = 'SACP';

interface Mapped {
  code: AppErrorCode;
  message: string;
  publicCode?: string;
}

/** Erros das procedures ACESSO_sp_* (migração 003) -> erro da aplicação. A mensagem do banco nunca é repassada. */
const PROCEDURE_ERRORS: Readonly<Record<number, Mapped>> = {
  52001: { code: 'VALIDATION', message: 'Login inválido: use letras, números, ponto, hífen ou sublinhado.' },
  52002: { code: 'VALIDATION', message: 'Informe o nome completo.' },
  52017: { code: 'VALIDATION', message: 'Informe ao menos 3 letras do nome.' },
  52010: { code: 'VALIDATION', message: 'Informe o novo perfil ou a situação.' },
  52004: { code: 'VALIDATION', message: 'Perfil inexistente ou inativo.', publicCode: 'INVALID_PROFILE' },
  52008: { code: 'VALIDATION', message: 'Pessoa inexistente ou inativa.', publicCode: 'INVALID_PERSON' },
  52005: { code: 'FORBIDDEN', message: 'Apenas administradores do SACP podem gerenciar usuários.' },
  52006: { code: 'FORBIDDEN', message: 'Você só pode conceder perfis de nível igual ou menor que o seu.', publicCode: 'LEVEL_NOT_ALLOWED' },
  52013: { code: 'FORBIDDEN', message: 'Você não pode alterar um usuário de nível maior que o seu.', publicCode: 'LEVEL_NOT_ALLOWED' },
  52011: { code: 'FORBIDDEN', message: 'Você não pode alterar o seu próprio acesso.', publicCode: 'SELF_CHANGE_NOT_ALLOWED' },
  52012: { code: 'NOT_FOUND', message: 'Usuário não encontrado no SACP.', publicCode: 'USER_NOT_FOUND' },
  52007: { code: 'CONFLICT', message: 'Este login já está cadastrado no SACP.', publicCode: 'LOGIN_EXISTS' },
  52009: { code: 'CONFLICT', message: 'Esta pessoa já tem um login no SACP.', publicCode: 'PERSON_ALREADY_IN_PROJECT' },
  52014: { code: 'CONFLICT', message: 'O usuário já está com esse perfil e situação.', publicCode: 'NO_CHANGE' },
  52015: { code: 'CONFLICT', message: 'O SACP precisa de pelo menos um administrador ativo.', publicCode: 'LAST_ADMIN' },
  // Violação de unicidade numa corrida entre duas gravações (chave primária / índice único).
  2627: { code: 'CONFLICT', message: 'Este login ou esta pessoa já está cadastrado no SACP.', publicCode: 'ALREADY_REGISTERED' },
  2601: { code: 'CONFLICT', message: 'Este login ou esta pessoa já está cadastrado no SACP.', publicCode: 'ALREADY_REGISTERED' },
  52016: {
    code: 'CONFLICT',
    message: 'Já existe uma pessoa com esse nome. Confirme se é a mesma pessoa.',
    publicCode: 'PERSON_CONFIRMATION_REQUIRED',
  },
};

export const ADMIN_UNAVAILABLE_MESSAGE = 'Cadastro de acesso indisponível. Tente novamente em instantes.';

export function translateAdminError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const mapped = PROCEDURE_ERRORS[Number(errorNumber(error))];
  if (mapped) return new AppError(mapped.code, mapped.message, undefined, mapped.publicCode);
  return Object.assign(new AppError('UNAVAILABLE', ADMIN_UNAVAILABLE_MESSAGE), { cause: error });
}

type Row = Record<string, unknown>;

function iso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return value instanceof Date ? value.toISOString() : String(value);
}

const text = (value: unknown): string | null => (value === null || value === undefined ? null : String(value));

function toUser(row: Row): AdminUserRecord {
  return {
    login: String(row.Login),
    name: String(row.Nome ?? ''),
    personId: Number(row.PessoaId),
    profile: String(row.Perfil ?? ''),
    level: Number(row.Nivel),
    active: row.UsuarioAtivo === true,
    personActive: row.PessoaAtiva === true,
    granted: row.AcessoLiberado === true,
    note: text(row.Observacao),
    createdBy: String(row.CriadoPor ?? ''),
    createdAt: iso(row.CriadoEm) ?? '',
    updatedBy: text(row.AtualizadoPor),
    updatedAt: iso(row.AtualizadoEm),
  };
}

function toProfile(row: Row): AdminProfileRecord {
  return { name: String(row.Perfil), level: Number(row.Nivel), description: text(row.Descricao) };
}

function toCandidate(row: Row): PersonCandidate {
  const projects = text(row.Projetos);
  return {
    personId: Number(row.PessoaId),
    name: String(row.NomeCompleto ?? ''),
    active: row.PessoaAtiva === true,
    loginInProject: text(row.LoginNoProjeto),
    projects: projects ? projects.split(',').map((item) => item.trim()).filter(Boolean) : [],
  };
}

function firstUser(recordset: readonly Row[] | undefined): AdminUserRecord {
  const row = recordset?.[0];
  if (!row) throw new AppError('UNAVAILABLE', ADMIN_UNAVAILABLE_MESSAGE);
  return toUser(row);
}

/**
 * Gestão de usuários via procedures dbo.ACESSO_sp_* (migração 003), que concentram as regras.
 * Leituras repetem em deadlock; escritas nunca (a procedure já é transacional).
 */
export function createAccessAdminRepository(getPool: () => Promise<sql.ConnectionPool>): AccessAdminRepository {
  const read = <T>(operation: () => Promise<T>): Promise<T> =>
    withDeadlockRetry(operation).catch((error: unknown) => { throw translateAdminError(error); });
  const write = <T>(operation: () => Promise<T>): Promise<T> =>
    operation().catch((error: unknown) => { throw translateAdminError(error); });

  return {
    listUsers: (actor) => read(async () => {
      const result = await (await getPool()).request()
        .input('Projeto', sql.VarChar(30), PROJECT)
        .input('ConcedidoPor', sql.VarChar(100), actor)
        .execute('dbo.ACESSO_sp_ListarUsuarios');
      return (result.recordset as Row[] | undefined ?? []).map(toUser);
    }),

    listProfiles: () => read(async () => {
      const result = await (await getPool()).request()
        .input('Projeto', sql.VarChar(30), PROJECT)
        .execute('dbo.ACESSO_sp_ListarPerfis');
      return (result.recordset as Row[] | undefined ?? []).map(toProfile);
    }),

    searchPeople: (actor, name) => read(async () => {
      const result = await (await getPool()).request()
        .input('Projeto', sql.VarChar(30), PROJECT)
        .input('ConcedidoPor', sql.VarChar(100), actor)
        .input('Nome', sql.VarChar(200), name)
        .execute('dbo.ACESSO_sp_BuscarPessoas');
      return (result.recordset as Row[] | undefined ?? []).map(toCandidate);
    }),

    createUser: (actor, input) => write(async () => {
      const result = await (await getPool()).request()
        .input('Projeto', sql.VarChar(30), PROJECT)
        .input('ConcedidoPor', sql.VarChar(100), actor)
        .input('Login', sql.VarChar(100), input.login)
        .input('NomeCompleto', sql.VarChar(200), input.name)
        .input('Perfil', sql.VarChar(30), input.profile)
        .input('PessoaId', sql.Int, input.personId)
        .input('CriarNovaPessoa', sql.Bit, input.createNewPerson)
        .input('Observacao', sql.VarChar(500), input.note)
        .execute('dbo.ACESSO_sp_CadastrarUsuario');
      return firstUser(result.recordset as Row[] | undefined);
    }),

    updateUser: (actor, login, changes) => write(async () => {
      const result = await (await getPool()).request()
        .input('Projeto', sql.VarChar(30), PROJECT)
        .input('ConcedidoPor', sql.VarChar(100), actor)
        .input('Login', sql.VarChar(100), login)
        .input('NovoPerfil', sql.VarChar(30), changes.profile ?? null)
        .input('Ativo', sql.Bit, changes.active ?? null)
        .input('Observacao', sql.VarChar(500), changes.note ?? null)
        .execute('dbo.ACESSO_sp_AlterarUsuario');
      return firstUser(result.recordset as Row[] | undefined);
    }),
  };
}
