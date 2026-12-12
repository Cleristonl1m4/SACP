import sql from 'mssql';
import { AppError } from '../application/errors.js';
import type { CigamUserDirectory } from '../application/ports.js';
import type { CigamUserRecord } from '../domain/types.js';
import { escapeLike } from '../domain/validation.js';
import { withDeadlockRetry } from './retry.js';

export const CIGAM_UNAVAILABLE_MESSAGE = 'Cigam indisponível. Tente novamente em instantes.';

// SOMENTE estas colunas: GEUSUARI guarda senhas (Senha, Senha_banco), que nunca são lidas.
const SELECT_USER = 'SELECT RTRIM(Cd_usuario) AS Cd_usuario, RTRIM(Usuario) AS Usuario, RTRIM(Nome) AS Nome FROM GEUSUARI';
const CI_AI = 'COLLATE Latin1_General_CI_AI';

// Busca (só exibição): sem esperar bloqueios (NOLOCK) e sem diferenciar caixa nem acento.
export const SEARCH_USERS_SQL = `${SELECT_USER.replace('SELECT', 'SELECT TOP (20)')} WITH (NOLOCK)
  WHERE Usuario ${CI_AI} LIKE N'%' + @term + N'%' ESCAPE N'\\'
     OR Nome ${CI_AI} LIKE N'%' + @term + N'%' ESCAPE N'\\'
  ORDER BY CASE WHEN RTRIM(Usuario) ${CI_AI} = @exact THEN 0 ELSE 1 END, RTRIM(Nome), RTRIM(Usuario)`;

// Conferência antes de gravar: leitura confirmada (sem NOLOCK) e diferenciando acento (só a caixa é ignorada).
export const FIND_USER_SQL = `${SELECT_USER.replace('SELECT', 'SELECT TOP (1)')}
  WHERE RTRIM(Usuario) COLLATE Latin1_General_CI_AS = @login`;

function toUser(row: Record<string, unknown>): CigamUserRecord {
  return {
    code: String(row.Cd_usuario ?? '').trim(),
    login: String(row.Usuario ?? '').trim().toUpperCase(),
    name: String(row.Nome ?? '').trim(),
  };
}

/** Usuários do Cigam (GEUSUARI), somente leitura e só código, login e nome. */
export function createCigamUserDirectory(getPool: () => Promise<sql.ConnectionPool>): CigamUserDirectory {
  const guarded = <T>(operation: () => Promise<T>): Promise<T> =>
    withDeadlockRetry(operation).catch((error: unknown) => {
      throw Object.assign(new AppError('UNAVAILABLE', CIGAM_UNAVAILABLE_MESSAGE), { cause: error });
    });

  return {
    searchUsers: (term) => guarded(async () => {
      const result = await (await getPool()).request()
        .input('term', sql.NVarChar(120), escapeLike(term))
        .input('exact', sql.NVarChar(60), term)
        .query(SEARCH_USERS_SQL);
      return (result.recordset as Record<string, unknown>[]).map(toUser);
    }),

    findUserByLogin: (login) => guarded(async () => {
      const result = await (await getPool()).request()
        .input('login', sql.NVarChar(100), login.trim())
        .query(FIND_USER_SQL);
      const row = (result.recordset as Record<string, unknown>[])[0];
      return row ? toUser(row) : null;
    }),
  };
}
