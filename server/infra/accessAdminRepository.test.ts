import type sql from 'mssql';
import { describe, expect, it } from 'vitest';
import { AppError } from '../application/errors.js';
import { createAccessAdminRepository } from './accessAdminRepository.js';

type Call = { procedure: string; inputs: Record<string, unknown> };

function poolWith(handler: (call: Call) => unknown) {
  const calls: Call[] = [];
  const pool = {
    request() {
      const inputs: Record<string, unknown> = {};
      const request = {
        input(name: string, _type: unknown, value: unknown) {
          inputs[name] = value;
          return request;
        },
        async execute(procedure: string) {
          const call = { procedure, inputs };
          calls.push(call);
          const result = handler(call);
          if (result instanceof Error) throw result;
          return { recordset: result };
        },
      };
      return request;
    },
  } as unknown as sql.ConnectionPool;
  return { repo: createAccessAdminRepository(async () => pool), calls };
}

const userRow = {
  Login: 'ANA', Nome: 'Ana', PessoaId: 4, Perfil: 'Consulta', Nivel: 1, UsuarioAtivo: true, PessoaAtiva: true,
  AcessoLiberado: true, Observacao: null, CriadoPor: 'CARLA', CriadoEm: new Date('2026-01-02T03:04:05Z'),
  AtualizadoPor: null, AtualizadoEm: null,
};

describe('accessAdminRepository', () => {
  it('chama as procedures com @Projeto=SACP e @ConcedidoPor do ator, e converte datas para ISO', async () => {
    const { repo, calls } = poolWith(() => [userRow]);
    const users = await repo.listUsers('carla');
    expect(calls[0]).toEqual({ procedure: 'dbo.ACESSO_sp_ListarUsuarios', inputs: { Projeto: 'SACP', ConcedidoPor: 'carla' } });
    expect(users[0]).toMatchObject({ login: 'ANA', personId: 4, level: 1, active: true, granted: true, createdAt: '2026-01-02T03:04:05.000Z', updatedAt: null });
  });

  it('perfis e pessoas (Projetos "SACP, OUTRO" vira lista)', async () => {
    const profiles = poolWith(() => [{ Perfil: 'Consulta', Nivel: 1, Descricao: null }]);
    expect(await profiles.repo.listProfiles()).toEqual([{ name: 'Consulta', level: 1, description: null }]);
    const people = poolWith(() => [
      { PessoaId: 1, NomeCompleto: 'Maria', PessoaAtiva: true, LoginNoProjeto: 'MARIA', Projetos: 'SACP, OUTRO' },
      { PessoaId: 2, NomeCompleto: 'Mario', PessoaAtiva: false, LoginNoProjeto: null, Projetos: null },
    ]);
    const found = await people.repo.searchPeople('carla', 'mar');
    expect(people.calls[0].inputs).toEqual({ Projeto: 'SACP', ConcedidoPor: 'carla', Nome: 'mar' });
    expect(found).toEqual([
      { personId: 1, name: 'Maria', active: true, loginInProject: 'MARIA', projects: ['SACP', 'OUTRO'] },
      { personId: 2, name: 'Mario', active: false, loginInProject: null, projects: [] },
    ]);
  });

  it('create e update passam os parâmetros e devolvem o usuário', async () => {
    const { repo, calls } = poolWith(() => [userRow]);
    await repo.createUser('carla', { login: 'ANA', name: 'Ana', profile: 'Consulta', personId: null, createNewPerson: true, note: null });
    expect(calls[0]).toEqual({
      procedure: 'dbo.ACESSO_sp_CadastrarUsuario',
      inputs: { Projeto: 'SACP', ConcedidoPor: 'carla', Login: 'ANA', NomeCompleto: 'Ana', Perfil: 'Consulta', PessoaId: null, CriarNovaPessoa: true, Observacao: null },
    });
    await repo.updateUser('carla', 'ANA', { active: false });
    expect(calls[1]).toEqual({
      procedure: 'dbo.ACESSO_sp_AlterarUsuario',
      inputs: { Projeto: 'SACP', ConcedidoPor: 'carla', Login: 'ANA', NovoPerfil: null, Ativo: false, Observacao: null },
    });
  });

  const table: Array<[number, number, string, string, string?]> = [
    [52001, 400, 'VALIDATION', 'Login inválido: use letras, números, ponto, hífen ou sublinhado.'],
    [52002, 400, 'VALIDATION', 'Informe o nome completo.'],
    [52017, 400, 'VALIDATION', 'Informe ao menos 3 letras do nome.'],
    [52010, 400, 'VALIDATION', 'Informe o novo perfil ou a situação.'],
    [52004, 400, 'VALIDATION', 'Perfil inexistente ou inativo.', 'INVALID_PROFILE'],
    [52008, 400, 'VALIDATION', 'Pessoa inexistente ou inativa.', 'INVALID_PERSON'],
    [52005, 403, 'FORBIDDEN', 'Apenas administradores do SACP podem gerenciar usuários.'],
    [52006, 403, 'FORBIDDEN', 'Você só pode conceder perfis de nível igual ou menor que o seu.', 'LEVEL_NOT_ALLOWED'],
    [52013, 403, 'FORBIDDEN', 'Você não pode alterar um usuário de nível maior que o seu.', 'LEVEL_NOT_ALLOWED'],
    [52011, 403, 'FORBIDDEN', 'Você não pode alterar o seu próprio acesso.', 'SELF_CHANGE_NOT_ALLOWED'],
    [52012, 404, 'NOT_FOUND', 'Usuário não encontrado no SACP.', 'USER_NOT_FOUND'],
    [52007, 409, 'CONFLICT', 'Este login já está cadastrado no SACP.', 'LOGIN_EXISTS'],
    [52009, 409, 'CONFLICT', 'Esta pessoa já tem um login no SACP.', 'PERSON_ALREADY_IN_PROJECT'],
    [52014, 409, 'CONFLICT', 'O usuário já está com esse perfil e situação.', 'NO_CHANGE'],
    [52015, 409, 'CONFLICT', 'O SACP precisa de pelo menos um administrador ativo.', 'LAST_ADMIN'],
    [52016, 409, 'CONFLICT', 'Já existe uma pessoa com esse nome. Confirme se é a mesma pessoa.', 'PERSON_CONFIRMATION_REQUIRED'],
  ];

  it.each(table)('erro %i da procedure -> %i %s', async (number, _status, code, message, publicCode) => {
    const raw = Object.assign(new Error('mensagem interna do banco'), { number });
    for (const failing of [raw, Object.assign(new Error('x'), { originalError: { number } })]) {
      const { repo } = poolWith(() => failing);
      const error = await repo.updateUser('carla', 'ANA', { active: false }).catch((e) => e);
      expect(error).toBeInstanceOf(AppError);
      expect(error).toMatchObject({ code, message, publicCode });
    }
  });

  it.each([2627, 2601])('violação de unicidade %i (corrida) -> 409 ALREADY_REGISTERED', async (number) => {
    const { repo } = poolWith(() => Object.assign(new Error('Violation of PRIMARY KEY constraint'), { number }));
    const error = await repo.createUser('carla', { login: 'A', name: 'Aaa', profile: 'Consulta', personId: null, createNewPerson: true, note: null }).catch((e) => e);
    expect(error).toMatchObject({
      code: 'CONFLICT',
      publicCode: 'ALREADY_REGISTERED',
      message: 'Este login ou esta pessoa já está cadastrado no SACP.',
    });
  });

  it('erro desconhecido -> UNAVAILABLE com cause, sem repassar a mensagem do banco', async () => {
    const cause = Object.assign(new Error('host interno 10.0.0.1'), { number: 208 });
    const { repo } = poolWith(() => cause);
    for (const run of [() => repo.listUsers('carla'), () => repo.createUser('carla', { login: 'A', name: 'Aaa', profile: 'Consulta', personId: null, createNewPerson: false, note: null })]) {
      const error = await run().catch((e) => e);
      expect(error).toMatchObject({ code: 'UNAVAILABLE', message: 'Cadastro de acesso indisponível. Tente novamente em instantes.' });
      expect(error.cause).toBe(cause);
    }
  });

  it('leitura repete em deadlock (1205); escrita não', async () => {
    let reads = 0;
    const read = poolWith(() => (++reads === 1 ? Object.assign(new Error('deadlock'), { number: 1205 }) : []));
    expect(await read.repo.listProfiles()).toEqual([]);
    expect(reads).toBe(2);

    let writes = 0;
    const write = poolWith(() => { writes += 1; return Object.assign(new Error('deadlock'), { number: 1205 }); });
    await expect(write.repo.updateUser('carla', 'ANA', { active: true })).rejects.toMatchObject({ code: 'UNAVAILABLE' });
    expect(writes).toBe(1);
  });
});
