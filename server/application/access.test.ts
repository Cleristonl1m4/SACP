import { describe, expect, it } from 'vitest';
import { fakeAccessRepo } from '../test/fakes.js';
import { createRoleChecker } from './access.js';
import { AppError } from './errors.js';

describe('createRoleChecker', () => {
  function setup() {
    let time = 1_000;
    const access = fakeAccessRepo();
    const check = createRoleChecker(access, { ttlMs: 60_000, now: () => time });
    return { access, check, advance: (ms: number) => { time += ms; } };
  }

  it('consulta o cadastro uma vez por login dentro da validade', async () => {
    const { access, check } = setup();
    expect(await check('ana')).toBe('autorizador');
    expect(await check(' ANA ')).toBe('autorizador');
    expect(access.lookups).toEqual(['ANA']);
  });

  it('depois da validade relê o cadastro e aplica a mudança', async () => {
    const { access, check, advance } = setup();
    await check('ana');
    access.records.ANA = { profile: 'Consulta', granted: true };
    advance(60_000);
    expect(await check('ana')).toBe('consulta');
    access.records.ANA = { profile: 'Consulta', granted: false };
    advance(60_000);
    await expect(check('ana')).rejects.toMatchObject({ publicCode: 'ACCESS_DENIED' });
  });

  it('recusa também fica no cache, e remember (login) a substitui', async () => {
    const { access, check } = setup();
    await expect(check('zeca')).rejects.toMatchObject({ publicCode: 'ACCESS_DENIED' });
    access.records.ZECA = { profile: 'Consulta', granted: true };
    await expect(check('zeca')).rejects.toMatchObject({ publicCode: 'ACCESS_DENIED' });
    check.remember('zeca', 'consulta');
    expect(await check('zeca')).toBe('consulta');
  });

  it('erro de banco não é guardado: propaga e a próxima chamada tenta de novo', async () => {
    const { access, check } = setup();
    const original = access.findByLogin.bind(access);
    access.findByLogin = async () => { throw new AppError('UNAVAILABLE', 'fora'); };
    await expect(check('ana')).rejects.toMatchObject({ code: 'UNAVAILABLE' });
    access.findByLogin = original;
    expect(await check('ana')).toBe('autorizador');
  });

  it('forget remove o login do cache: a próxima chamada relê o cadastro na hora', async () => {
    const { access, check } = setup();
    expect(await check('ana')).toBe('autorizador');
    access.records.ANA = { profile: 'Consulta', granted: true };
    expect(await check('ana')).toBe('autorizador');
    check.forget(' ana ');
    expect(await check('ana')).toBe('consulta');
  });

  it('forget durante uma leitura em andamento: o resultado antigo não é gravado no cache', async () => {
    const { access, check } = setup();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const original = access.findByLogin.bind(access);
    access.findByLogin = async (login) => {
      const stale = await original(login);
      await gate;
      return stale;
    };
    const pending = check('ana');
    await Promise.resolve();
    access.findByLogin = original;
    access.records.ANA = { profile: 'Consulta', granted: true };
    check.forget('ana');
    release();
    expect(await pending).toBe('autorizador'); // a leitura em andamento devolve o que leu...
    expect(await check('ana')).toBe('consulta'); // ...mas não ficou no cache: a próxima relê
  });

  it('detail devolve o marco changedAt do cadastro; remember aceita o marco', async () => {
    const { access, check } = setup();
    access.records.ANA = { profile: 'Autorizador', granted: true, changedAt: 5_000 };
    expect(await check.detail('ana')).toEqual({ role: 'autorizador', changedAt: 5_000 });
    check.remember('bob', 'consulta', 7);
    expect(await check.detail('bob')).toEqual({ role: 'consulta', changedAt: 7 });
    check.remember('zed', 'consulta');
    expect(await check.detail('zed')).toEqual({ role: 'consulta', changedAt: null });
  });
});
