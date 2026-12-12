import type sql from 'mssql';
import { describe, expect, it } from 'vitest';
import { createCigamUserDirectory, FIND_USER_SQL, SEARCH_USERS_SQL } from './cigamUserDirectory.js';

function poolWith(handler: (query: string, inputs: Record<string, unknown>) => unknown) {
  const queries: Array<{ query: string; inputs: Record<string, unknown> }> = [];
  const pool = {
    request() {
      const inputs: Record<string, unknown> = {};
      const request = {
        input(name: string, _type: unknown, value: unknown) { inputs[name] = value; return request; },
        async query(query: string) {
          queries.push({ query, inputs });
          const result = handler(query, inputs);
          if (result instanceof Error) throw result;
          return { recordset: result };
        },
      };
      return request;
    },
  } as unknown as sql.ConnectionPool;
  return { directory: createCigamUserDirectory(async () => pool), queries };
}

describe('cigamUserDirectory', () => {
  it('o SQL lê só Cd_usuario, Usuario e Nome, e nunca senha nem SELECT *', () => {
    for (const query of [SEARCH_USERS_SQL, FIND_USER_SQL]) {
      expect(query).not.toMatch(/senha/i);
      expect(query).not.toContain('*');
      expect(query).toMatch(/SELECT (TOP \(\d+\) )?RTRIM\(Cd_usuario\) AS Cd_usuario, RTRIM\(Usuario\) AS Usuario, RTRIM\(Nome\) AS Nome FROM GEUSUARI/);
    }
  });

  it('a busca não espera bloqueios; a conferência antes de gravar lê confirmado e diferencia acento', () => {
    expect(SEARCH_USERS_SQL).toContain('FROM GEUSUARI WITH (NOLOCK)');
    expect(FIND_USER_SQL).not.toContain('NOLOCK');
    expect(FIND_USER_SQL).not.toContain('_AI');
    expect(FIND_USER_SQL).toContain('Latin1_General_CI_AS');
  });

  it('busca escapa curingas, parametriza e mapeia (login em maiúsculas, sem espaços)', async () => {
    const { directory, queries } = poolWith(() => [{ Cd_usuario: '012 ', Usuario: ' ana.lima ', Nome: ' Ana Lima ' }]);
    const found = await directory.searchUsers('50%_[x]');
    expect(found).toEqual([{ code: '012', login: 'ANA.LIMA', name: 'Ana Lima' }]);
    expect(queries[0].inputs).toEqual({ term: '50\\%\\_\\[x]', exact: '50%_[x]' });
    expect(queries[0].query).toBe(SEARCH_USERS_SQL);
  });

  it('findUserByLogin devolve o usuário ou null', async () => {
    const hit = poolWith(() => [{ Cd_usuario: '001', Usuario: 'CARLA', Nome: 'Carla' }]);
    expect(await hit.directory.findUserByLogin(' carla ')).toEqual({ code: '001', login: 'CARLA', name: 'Carla' });
    expect(hit.queries[0].inputs).toEqual({ login: 'carla' });
    const miss = poolWith(() => []);
    expect(await miss.directory.findUserByLogin('x')).toBeNull();
  });

  it('erro de banco -> UNAVAILABLE com cause, sem repassar a mensagem; repete 1205 e 601', async () => {
    const cause = Object.assign(new Error('host 10.0.0.9 recusou'), { number: 208 });
    const { directory } = poolWith(() => cause);
    const error = await directory.searchUsers('ana').catch((e) => e);
    expect(error).toMatchObject({ code: 'UNAVAILABLE', message: 'Cigam indisponível. Tente novamente em instantes.' });
    expect(error.cause).toBe(cause);

    for (const number of [1205, 601]) {
      let calls = 0;
      const retry = poolWith(() => (++calls === 1 ? Object.assign(new Error('x'), { number }) : []));
      expect(await retry.directory.findUserByLogin('ana')).toBeNull();
      expect(calls).toBe(2);
    }
  });
});
