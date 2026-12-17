import sql from 'mssql';
import type { DbSettings } from '../config/env.js';

/** CIGAM_WRITE: conexão separada, usada só para gravar o acompanhamento na GEACOMP. */
export type DbName = 'REPTEC' | 'CIGAM' | 'CIGAM_WRITE';

function toSqlConfig(name: DbName, settings: DbSettings): sql.config {
  if (name !== 'REPTEC' && !settings.host) {
    throw new Error('Configure CIGAM_DB_HOST ou DB_HOST para habilitar consultas ao Cigam.');
  }
  return {
    server: settings.host as string,
    database: settings.database,
    user: settings.user,
    password: settings.password,
    port: settings.port,
    options: { encrypt: settings.encrypt, trustServerCertificate: settings.trustServerCertificate },
    pool: { min: 0, max: settings.poolMax, idleTimeoutMillis: 30000 },
  };
}

/** Pools lazy: conecta na primeira utilização e descarta a promessa em caso de falha. */
export function createDatabases(settings: { reptec: DbSettings; cigam: DbSettings; cigamWrite?: DbSettings }) {
  const pools: Partial<Record<DbName, Promise<sql.ConnectionPool>>> = {};
  function getPool(name: DbName): Promise<sql.ConnectionPool> {
    const cached = pools[name];
    if (cached) return cached;
    const chosen = name === 'REPTEC' ? settings.reptec : name === 'CIGAM' ? settings.cigam : settings.cigamWrite;
    if (!chosen) return Promise.reject(new Error('Conexão de escrita do Cigam não configurada.'));
    const config = toSqlConfig(name, chosen);
    const promise: Promise<sql.ConnectionPool> = new sql.ConnectionPool(config).connect().catch((error: unknown) => {
      delete pools[name];
      throw error;
    });
    pools[name] = promise;
    return promise;
  }
  async function healthCheck(): Promise<{ reptec: 'ok' | 'unavailable'; cigam: 'ok' | 'unavailable' }> {
    const check = async (name: DbName) => {
      try {
        await (await getPool(name)).request().query('SELECT 1 AS healthy');
        return 'ok' as const;
      } catch {
        return 'unavailable' as const;
      }
    };
    const [reptec, cigam] = await Promise.all([check('REPTEC'), check('CIGAM')]);
    return { reptec, cigam };
  }
  return { getPool, healthCheck };
}
