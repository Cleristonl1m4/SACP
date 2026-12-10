import { describe, expect, it } from 'vitest';
import { authorizerUser, fakeAccessRepo, fakeCigamAuth, viewerUser } from '../test/fakes.js';
import { AppError } from './errors.js';
import { login } from './login.js';

function deps(records?: Parameters<typeof fakeAccessRepo>[0]) {
  const cigamAuth = fakeCigamAuth({
    ana: { password: 'ok', user: authorizerUser },
    bob: { password: 'ok', user: viewerUser },
    // LoginUsuario do Cigam em maiúsculas, digitado em minúsculas.
    chefe: { password: 'ok', user: { Codigo: 'E92', NomeUsuario: 'Chefe', LoginUsuario: 'CHEFE', TipoAcesso: 'Ambos' } },
    // Credencial válida no Cigam, mas sem cadastro no SACP.
    zeca: { password: 'ok', user: { Codigo: 9, NomeUsuario: 'Zeca', LoginUsuario: 'zeca', TipoAcesso: 'Ambos' } },
  });
  return { cigamAuth, access: fakeAccessRepo(records) };
}

async function failure(promise: Promise<unknown>): Promise<AppError> {
  try { await promise; } catch (e) { return e as AppError; }
  throw new Error('esperava erro');
}

describe('login', () => {
  it('recusa e-mail sem consultar o Cigam nem o cadastro', async () => {
    const d = deps();
    const error = await failure(login(d, { NomeUsuario: 'ana@exemplo.com.br', Senha: 'ok' }));
    expect(error).toBeInstanceOf(AppError);
    expect(error.code).toBe('VALIDATION');
    expect(d.cigamAuth.calls).toBe(0);
    expect(d.access.lookups).toEqual([]);
  });

  it('aceita o nome de usuário Cigam e usa o perfil do cadastro', async () => {
    const d = deps();
    const user = await login(d, { NomeUsuario: ' ana ', Senha: 'ok' });
    expect(user.role).toBe('autorizador');
    expect(d.cigamAuth.calls).toBe(1);
    expect(d.access.lookups).toEqual(['ANA']);
  });

  it('perfil Consulta e Administrador vêm do cadastro', async () => {
    expect((await login(deps(), { NomeUsuario: 'bob', Senha: 'ok' })).role).toBe('consulta');
    const d = deps({ CHEFE: { profile: 'Administrador', granted: true } });
    const admin = await login(d, { NomeUsuario: 'chefe', Senha: 'ok' });
    expect(admin.role).toBe('administrador');
    expect(d.access.lookups).toEqual(['CHEFE']);
  });

  it('credencial inválida -> 401 sem consultar o cadastro', async () => {
    const d = deps();
    const error = await failure(login(d, { NomeUsuario: 'ana', Senha: 'errada' }));
    expect(error.publicCode).toBe('INVALID_CREDENTIALS');
    expect(d.access.lookups).toEqual([]);
  });

  it('sem cadastro no SACP -> 403 ACCESS_DENIED', async () => {
    const error = await failure(login(deps(), { NomeUsuario: 'zeca', Senha: 'ok' }));
    expect(error.code).toBe('FORBIDDEN');
    expect(error.publicCode).toBe('ACCESS_DENIED');
  });

  it('cadastro com acesso não liberado (inativo) -> 403 ACCESS_DENIED', async () => {
    const error = await failure(login(deps({ ANA: { profile: 'Autorizador', granted: false } }), { NomeUsuario: 'ana', Senha: 'ok' }));
    expect(error.publicCode).toBe('ACCESS_DENIED');
  });

  it('perfil desconhecido no cadastro -> 403 ACCESS_DENIED', async () => {
    const error = await failure(login(deps({ ANA: { profile: 'Gestor', granted: true } }), { NomeUsuario: 'ana', Senha: 'ok' }));
    expect(error.publicCode).toBe('ACCESS_DENIED');
  });

  it('Cigam sem LoginUsuario ou com formato inválido -> 401 sem consultar o cadastro', async () => {
    for (const LoginUsuario of [undefined, '', 'A B', 'x'.repeat(101), "ANA'--"]) {
      const d = deps();
      d.cigamAuth.authenticate = async () => ({ Codigo: 7, NomeUsuario: 'Ana', LoginUsuario, TipoAcesso: 'Ambos' });
      const error = await failure(login(d, { NomeUsuario: 'ana', Senha: 'ok' }));
      expect(error.code).toBe('UNAUTHENTICATED');
      expect(d.access.lookups).toEqual([]);
    }
  });

  it('a chave do cadastro é o LoginUsuario do Cigam, não o texto digitado', async () => {
    const d = deps({ CHEFE: { profile: 'Administrador', granted: true } });
    d.cigamAuth.authenticate = async () => ({ Codigo: 'E92', NomeUsuario: 'Chefe', LoginUsuario: 'chefe', TipoAcesso: 'Ambos' });
    const user = await login(d, { NomeUsuario: 'apelido', Senha: 'ok' });
    expect(d.access.lookups).toEqual(['CHEFE']);
    expect(user.loginUsuario).toBe('chefe');
  });

  it('falha ao ler o cadastro -> erro propagado, sem login', async () => {
    const d = deps();
    d.access.findByLogin = async () => { throw new Error('banco fora'); };
    await expect(login(d, { NomeUsuario: 'ana', Senha: 'ok' })).rejects.toThrow('banco fora');
  });
});
