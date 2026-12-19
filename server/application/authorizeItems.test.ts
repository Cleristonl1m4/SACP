import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { User } from '../domain/types.js';
import { authorizerUser, eligibleItem, fakeCigamAuth, fakeCigamRepo, fakeReptecRepo, fakeAccessRepo, viewerUser } from '../test/fakes.js';
import { authorizeItems } from './authorizeItems.js';
import { AppError } from './errors.js';

const user: User = { id: '7', name: 'Ana', loginUsuario: 'ana', tipoAcesso: 'Ambos', role: 'autorizador' };

function setup(existing: Record<string, number> = {}) {
  const cigamAuth = fakeCigamAuth({
    ana: { password: 'ok', user: authorizerUser },
    bob: { password: 'ok', user: viewerUser },
    other: { password: 'ok', user: { ...authorizerUser, Codigo: 99 } },
  });
  const reptec = fakeReptecRepo(existing);
  const deps = {
    cigamAuth,
    access: fakeAccessRepo(),
    cigam: fakeCigamRepo([eligibleItem('1'), eligibleItem('2')]),
    reptec,
  };
  return { deps, reptec };
}
const entry = (lineSequence: string, percent = 2.5, orderNumber = '100') => ({ orderNumber, lineSequence, percent });
const body = (entries: unknown[], extra = {}) => ({ entries, confirmationPassword: 'ok', ...extra });

async function failure(promise: Promise<unknown>): Promise<AppError> {
  try { await promise; } catch (e) { return e as AppError; }
  throw new Error('esperava erro');
}

describe('authorizeItems', () => {
  it('grava itens novos', async () => {
    const { deps, reptec } = setup();
    const r = await authorizeItems(deps, { user, body: body([entry('1'), entry('2', 3)]) });
    expect(r).toEqual({ orderNumber: '100', created: 2, replaced: 0 });
    expect(reptec.store.get('2')).toBe(3);
  });

  it('senha inválida -> 401 INVALID_CONFIRMATION_PASSWORD', async () => {
    const { deps } = setup();
    const e = await failure(authorizeItems(deps, { user, body: { ...body([entry('1')]), confirmationPassword: 'errada' } }));
    expect(e.code).toBe('UNAUTHENTICATED');
    expect(e.publicCode).toBe('INVALID_CONFIRMATION_PASSWORD');
  });

  it('usuário diferente -> 401 IDENTITY_MISMATCH', async () => {
    const { deps } = setup();
    const e = await failure(authorizeItems(deps, { user: { ...user, loginUsuario: 'other' }, body: body([entry('1')]) }));
    expect(e.code).toBe('UNAUTHENTICATED');
    expect(e.publicCode).toBe('IDENTITY_MISMATCH');
  });

  it('perfil Consulta no cadastro -> 403 sem gravar', async () => {
    const { deps, reptec } = setup();
    const e = await failure(authorizeItems(deps, { user: { ...user, id: '8', loginUsuario: 'bob' }, body: body([entry('1')]) }));
    expect(e.code).toBe('FORBIDDEN');
    expect(reptec.commits).toBe(0);
  });

  it('relê o cadastro na confirmação: acesso revogado depois do login -> 403 ACCESS_DENIED sem gravar', async () => {
    const { deps, reptec } = setup();
    deps.access.records.ANA = { profile: 'Autorizador', granted: false };
    const e = await failure(authorizeItems(deps, { user, body: body([entry('1')]) }));
    expect(e.publicCode).toBe('ACCESS_DENIED');
    expect(reptec.store.size).toBe(0);
  });

  it('relê o cadastro na confirmação: rebaixado para Consulta depois do login -> 403 sem gravar', async () => {
    const { deps, reptec } = setup();
    deps.access.records.ANA = { profile: 'Consulta', granted: true };
    const e = await failure(authorizeItems(deps, { user, body: body([entry('1')]) }));
    expect(e.code).toBe('FORBIDDEN');
    expect(reptec.store.size).toBe(0);
  });

  it('Administrador também autoriza', async () => {
    const { deps } = setup();
    deps.access.records.ANA = { profile: 'Administrador', granted: true };
    const r = await authorizeItems(deps, { user: { ...user, role: 'administrador' }, body: body([entry('1')]) });
    expect(r.created).toBe(1);
  });

  it('item inelegível -> 400', async () => {
    const { deps } = setup();
    const e = await failure(authorizeItems(deps, { user, body: body([entry('1'), entry('9')]) }));
    expect(e.code).toBe('VALIDATION');
  });

  it('pedido do cliente 101 (excluído) -> 400 sem gravar', async () => {
    const { deps, reptec } = setup();
    deps.cigam = fakeCigamRepo([{ ...eligibleItem('1'), customer_code: '101   ' }]);
    const e = await failure(authorizeItems(deps, { user, body: body([entry('1')]) }));
    expect(e.code).toBe('VALIDATION');
    expect(reptec.store.size).toBe(0);
    expect(reptec.commits).toBe(0);
  });

  it('pedido com prefixo CT (excluído) -> 400 sem gravar', async () => {
    const { deps, reptec } = setup();
    deps.cigam = fakeCigamRepo([eligibleItem('1', 'CT347441')]);
    const e = await failure(authorizeItems(deps, { user, body: body([entry('1', 2.5, 'CT347441')]) }));
    expect(e.code).toBe('VALIDATION');
    expect(reptec.store.size).toBe(0);
    expect(reptec.commits).toBe(0);
  });

  it('existente sem confirmação -> 409 com replacements e sem alterar', async () => {
    const { deps, reptec } = setup({ '1': 1 });
    const e = await failure(authorizeItems(deps, { user, body: body([entry('1', 5), entry('2')]) }));
    expect(e.code).toBe('CONFLICT');
    expect(e.details?.replacements).toEqual([
      { orderNumber: '100', lineSequence: '1', previousPercent: 1, requestedPercent: 5 },
    ]);
    expect(reptec.store.get('1')).toBe(1);
    expect(reptec.store.has('2')).toBe(false);
    expect(reptec.rollbacks).toBe(1);
  });

  it('com confirmação -> substitui', async () => {
    const { deps, reptec } = setup({ '1': 1 });
    const r = await authorizeItems(deps, { user, body: body([entry('1', 5), entry('2')], { confirmReplacement: true }) });
    expect(r).toMatchObject({ created: 1, replaced: 1 });
    expect(reptec.store.get('1')).toBe(5);
  });

  it('sequências duplicadas -> 400', async () => {
    const { deps } = setup();
    const e = await failure(authorizeItems(deps, { user, body: body([entry('1'), entry('1')]) }));
    expect(e.code).toBe('VALIDATION');
  });

  it('pedidos misturados -> 400', async () => {
    const { deps } = setup();
    const e = await failure(authorizeItems(deps, { user, body: body([entry('1'), entry('2', 1, '101')]) }));
    expect(e.code).toBe('VALIDATION');
  });

  it('percentual, pedido e sequência inválidos -> 400 sem consultar o Cigam', async () => {
    const { deps } = setup();
    for (const entries of [[entry('1', 2.555)], [entry('1', 1, '12-34')], [entry('x')], []]) {
      const e = await failure(authorizeItems(deps, { user, body: body(entries) }));
      expect(e.code).toBe('VALIDATION');
    }
    expect((deps.cigamAuth as unknown as { calls: number }).calls).toBe(0);
  });

  describe('acompanhamento no Cigam ligado', () => {
    const followup = { publicBaseUrl: 'https://sacp.example' };

    it('registra histórico, link e fila na mesma transação, com o percentual anterior', async () => {
      const { deps, reptec } = setup({ '2': 1.5 });
      await authorizeItems({ ...deps, followup }, { user, body: body([entry('1'), entry('2', 3)], { confirmReplacement: true }) });
      expect(reptec.events.map((e) => [e.event.write.item.item_sequence, e.event.write.percent, e.event.previousPercent]))
        .toEqual([['1', 2.5, null], ['2', 3, 1.5]]);
      for (const { event } of reptec.events) {
        const match = /^https:\/\/sacp\.example\/comissao\/#([A-Za-z0-9_-]{43})$/.exec(event.link);
        expect(match).not.toBeNull();
        // O banco guarda só o hash do token.
        expect(event.tokenHash.equals(createHash('sha256').update(match![1]).digest())).toBe(true);
      }
      expect(new Set(reptec.events.map((e) => e.event.link)).size).toBe(2);
    });

    it('conflito sem confirmação não grava histórico nem fila', async () => {
      const { deps, reptec } = setup({ '1': 1.5 });
      await failure(authorizeItems({ ...deps, followup }, { user, body: body([entry('1')]) }));
      expect(reptec.events).toHaveLength(0);
    });
  });

  it('acompanhamento desligado: autoriza como antes, sem histórico', async () => {
    const { deps, reptec } = setup();
    await authorizeItems(deps, { user, body: body([entry('1')]) });
    expect(reptec.events).toHaveLength(0);
  });
});
