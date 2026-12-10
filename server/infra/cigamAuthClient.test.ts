import { describe, expect, it } from 'vitest';
import { AppError } from '../application/errors.js';
import { createCigamAuthClient } from './cigamAuthClient.js';

const json = (body: unknown, init: ResponseInit = {}) => new Response(JSON.stringify(body), {
  status: 200,
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  ...init,
});

function client(fetchImpl: typeof fetch, extra = {}) {
  return createCigamAuthClient({ loginUrl: 'https://cigam.test/login', timeoutMs: 1000, fetchImpl, ...extra });
}

async function failure(promise: Promise<unknown>): Promise<AppError> {
  try { await promise; } catch (e) { return e as AppError; }
  throw new Error('esperava erro');
}

describe('CigamAuthClient', () => {
  it('sucesso: devolve o usuário e envia redirect=error', async () => {
    let init: RequestInit | undefined;
    const api = client(async (_url, options) => {
      init = options;
      return json({ success: true, data: [{ Codigo: 7, NomeUsuario: 'Ana' }] });
    });
    expect(await api.authenticate('ana', 'segredo')).toEqual({ Codigo: 7, NomeUsuario: 'Ana' });
    expect(init?.redirect).toBe('error');
    expect(JSON.parse(String(init?.body))).toEqual({ NomeUsuario: 'ana', Senha: 'segredo' });
  });

  it('credencial inválida -> null', async () => {
    const api = client(async () => json({ success: false, data: [] }, { status: 401 }));
    expect(await api.authenticate('ana', 'x')).toBeNull();
  });

  it('formato real de sucesso do Cigam (hash, messages, data[0]) -> usuário', async () => {
    const real = {
      success: true,
      hash: '00000000-0000-0000-0000-000000000000',
      messages: ['Usuário logado.'],
      data: [{
        Codigo: 'X01', NomeUsuario: 'USUARIO TESTE', Empresa: '0001', CpfCnpj: null, Email: null,
        NomeEmpresa: null, SessaoCriada: true, Mensagem: 'Usuário logado.', ModulosUsuario: 'CO;FA',
        VariacaoAmbiente: '', EmpresaLogada: '', ExtensaoImagemUsuario: 'jpg',
        LoginUsuario: 'USUTESTE', TipoAcesso: 'Ambos', FormaAcesso: 'Web',
      }],
      tipoLogin: 'cigam',
    };
    const api = client(async () => json(real));
    const user = await api.authenticate('usuteste', 'x');
    expect(user).toMatchObject({ Codigo: 'X01', LoginUsuario: 'USUTESTE', TipoAcesso: 'Ambos' });
  });

  it('formato real de falha do Cigam (401, data como objeto) -> null', async () => {
    const real = {
      success: false, hash: '', messages: ['Usuário ou senha inválidos.'],
      data: { CodigoMensagem: '0', EmailUsuario: '' }, tipoLogin: null,
    };
    const api = client(async () => json(real, { status: 401 }));
    expect(await api.authenticate('usuteste', 'x')).toBeNull();
  });

  it('resposta não-JSON -> UPSTREAM genérico', async () => {
    const api = client(async () => new Response('<html>erro interno</html>', { headers: { 'Content-Type': 'text/html' } }));
    const error = await failure(api.authenticate('ana', 'x'));
    expect(error.code).toBe('UPSTREAM');
    expect(error.message).toBe('A API Cigam retornou uma resposta inválida.');
  });

  it('corpo acima do limite -> UPSTREAM', async () => {
    const api = client(async () => json({ success: true, data: [{ pad: 'x'.repeat(200) }] }), { maxResponseBytes: 100 });
    expect((await failure(api.authenticate('ana', 'x'))).code).toBe('UPSTREAM');
  });

  it('redirect (fetch rejeita com redirect=error) -> UPSTREAM sem vazar detalhes', async () => {
    const api = client(async () => { throw new TypeError('fetch failed: redirect mode is set to error'); });
    const error = await failure(api.authenticate('ana', 'x'));
    expect(error.code).toBe('UPSTREAM');
    expect(error.message).not.toContain('redirect');
  });

  it('timeout -> UPSTREAM', async () => {
    const api = createCigamAuthClient({
      loginUrl: 'https://cigam.test/login',
      timeoutMs: 20,
      fetchImpl: (_url, init) => new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
      }),
    });
    expect((await failure(api.authenticate('ana', 'x'))).code).toBe('UPSTREAM');
  });

  it('sem loginUrl -> UNAVAILABLE', async () => {
    const api = createCigamAuthClient({ timeoutMs: 1000 });
    expect((await failure(api.authenticate('ana', 'x'))).code).toBe('UNAVAILABLE');
  });
});
