import sql from 'mssql';
import { AppError } from '../application/errors.js';
import type { AccessRepository } from '../application/ports.js';
import type { AccessRecord } from '../domain/types.js';
import { withDeadlockRetry } from './retry.js';

/**
 * Cadastro central de permissões (migração 002), somente leitura.
 * Lê apenas a visão do projeto SACP: os usuários de outros projetos não passam por aqui.
 */
export function createAccessRepository(getPool: () => Promise<sql.ConnectionPool>): AccessRepository {
  return {
    findByLogin: (login) => withDeadlockRetry(async () => {
      if (!login) return null;
      const result = await (await getPool()).request()
        .input('login', sql.VarChar(100), login)
        .query(`SELECT TOP (1) [Login], [Nome], [Perfil], [Nivel], [AcessoLiberado], [AcessoAlteradoEm]
          FROM dbo.ACESSO_vw_SACP
          WHERE [Login] = @login`);
      const row = result.recordset[0];
      if (!row) return null;
      const record: AccessRecord = {
        login: String(row.Login),
        name: String(row.Nome ?? ''),
        profile: String(row.Perfil ?? ''),
        level: Number(row.Nivel),
        granted: row.AcessoLiberado === true,
        changedAt: row.AcessoAlteradoEm instanceof Date ? row.AcessoAlteradoEm.getTime() : null,
      };
      return record;
    }).catch((error: unknown) => {
      // Falha fechada com status claro: sem cadastro legível, ninguém entra (503).
      throw Object.assign(
        new AppError('UNAVAILABLE', 'Cadastro de acesso indisponível. Tente novamente em instantes.'),
        { cause: error },
      );
    }),
  };
}
