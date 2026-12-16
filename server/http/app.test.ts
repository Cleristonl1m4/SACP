import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { AppError } from '../application/errors.js';
import type { Logger } from '../application/ports.js';
import { createCigamAuthClient } from '../infra/cigamAuthClient.js';
import { createSessionManager } from '../infra/session.js';
import { adminUser, authorizerUser, eligibleItem, fakeAccessAdminRepo, fakeCigamUserDirectory, type FakeAdminPersonSeed, type FakeAdminUserSeed, fakeCigamAuth, fakeCigamRepo, fakeReptecRepo, fakeAccessRepo, reportRow, silentLogger, viewerUser } from '../test/fakes.js';

const ORIGIN = 'http://localhost:5173';

function setup(options: { existing?: Record<string, number>; access?: Parameters<typeof fakeAccessRepo>[0]; adminUsers?: FakeAdminUserSeed[]; people?: FakeAdminPersonSeed[]; logger?: Logger; cigamUsers?: Parameters<typeof fakeCigamUserDirectory>[0]; followup?: { publicBaseUrl: string } } = {}) {
  const access = fakeAccessRepo(options.access && { ...options.access });
  const cigamUsers = fakeCigamUserDirectory(options.cigamUsers ?? [
    'carla', 'ana', 'bob', 'novo.user', 'outro', 'msouza', 'msouza2',
    { login: 'maria.s', name: 'Maria Souza' },
  ]);
  const accessAdmin = fakeAccessAdminRepo({ access, users: options.adminUsers, people: options.people });
  const session = createSessionManager({ secret: 'y'.repeat(40), ttlSeconds: 600, cookieSecure: false });
  const reptec = fakeReptecRepo(options.existing);
  const app = createApp({
    session,
    cigamAuth: fakeCigamAuth({
      ana: { password: 'ok', user: authorizerUser },
      bob: { password: 'ok', user: viewerUser },
      carla: { password: 'ok', user: adminUser },
    }),
    cigam: fakeCigamRepo([eligibleItem('1')]),
    reptec,
    access,
    accessAdmin,
    cigamUsers,
    logger: options.logger ?? silentLogger,
    healthCheck: async () => ({ reptec: 'ok', cigam: 'ok' }),
    appOrigin: ORIGIN,
    followup: options.followup,
    rateLimitCleanupMs: 0,
    accessCacheMs: 0,
  });
  return { app, reptec, access, accessAdmin, cigamUsers };
}

async function loginAs(app: ReturnType<typeof setup>['app'], user = 'ana') {
  const res = await request(app).post('/api/auth/login').set('Origin', ORIGIN)
    .send({ NomeUsuario: user, Senha: 'ok' });
  return { res, cookie: (res.headers['set-cookie'] as unknown as string[] | undefined)?.[0].split(';')[0] ?? '' };
}

const payload = (extra = {}) => ({
  entries: [{ orderNumber: '100', lineSequence: '1', percent: 2.5 }],
  confirmationPassword: 'ok',
  ...extra,
});

describe('http', () => {
  it('login sem Origin -> 403', async () => {
    const { app } = setup();
    const res = await request(app).post('/api/auth/login').send({ NomeUsuario: 'ana', Senha: 'ok' });
    expect(res.status).toBe(403);
  });

  it('login com e-mail -> 400', async () => {
    const { app } = setup();
    const res = await request(app).post('/api/auth/login').set('Origin', ORIGIN)
      .send({ NomeUsuario: ' ana@exemplo.com.br ', Senha: 'ok' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Use seu nome de usuário Cigam. O login não aceita e-mail.', code: 'VALIDATION_ERROR' });
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('login ok seta cookie HttpOnly e não vaza loginUsuario', async () => {
    const { app } = setup();
    const { res } = await loginAs(app);
    expect(res.status).toBe(200);
    expect(res.headers['set-cookie'][0]).toMatch(/sacp_session=.+HttpOnly/);
    expect(res.body.user).toEqual({ id: '7', name: 'Ana', tipoAcesso: 'Ambos', role: 'autorizador' });
  });

  it('login sem cadastro no SACP -> 403 ACCESS_DENIED, sem cookie e sem contar como senha errada', async () => {
    const { app } = setup({ access: { ANA: { profile: 'Autorizador', granted: true } } });
    for (let attempt = 0; attempt < 7; attempt += 1) {
      const res = await request(app).post('/api/auth/login').set('Origin', ORIGIN).send({ NomeUsuario: 'bob', Senha: 'ok' });
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('ACCESS_DENIED');
      expect(res.headers['set-cookie']).toBeUndefined();
    }
  });

  it('acesso revogado durante a sessão -> 401 SESSION_REQUIRED e cookie limpo', async () => {
    const { app, access } = setup();
    const { cookie } = await loginAs(app);
    expect((await request(app).get('/api/orders?number=100').set('Cookie', cookie)).status).toBe(200);
    access.records.ANA = { profile: 'Autorizador', granted: false };
    const res = await request(app).get('/api/orders?number=100').set('Cookie', cookie);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('SESSION_REQUIRED');
    expect(res.body.reason).toBe('ACCESS_REVOKED');
    expect(res.headers['set-cookie'][0]).toMatch(/sacp_session=;/);
    // A sessão foi revogada: devolver o acesso não reaproveita o cookie antigo.
    access.records.ANA = { profile: 'Autorizador', granted: true };
    expect((await request(app).get('/api/orders?number=100').set('Cookie', cookie)).status).toBe(401);
  });

  it('perfil rebaixado durante a sessão vale na hora: /auth/me e gravação usam o papel atual', async () => {
    const { app, access, reptec } = setup();
    const { cookie } = await loginAs(app);
    access.records.ANA = { profile: 'Consulta', granted: true };
    expect((await request(app).get('/api/auth/me').set('Cookie', cookie)).body.user.role).toBe('consulta');
    const res = await request(app).post('/api/authorizations').set('Origin', ORIGIN).set('Cookie', cookie).send(payload());
    expect(res.status).toBe(403);
    expect(reptec.commits).toBe(0);
  });

  it('cadastro indisponível no login -> 503 sem cookie', async () => {
    const { app, access } = setup();
    access.findByLogin = async () => { throw new AppError('UNAVAILABLE', 'Cadastro de acesso indisponível.'); };
    const res = await request(app).post('/api/auth/login').set('Origin', ORIGIN).send({ NomeUsuario: 'ana', Senha: 'ok' });
    expect(res.status).toBe(503);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('cadastro indisponível durante a sessão -> 503, sem servir dados', async () => {
    const { app, access } = setup();
    const { cookie } = await loginAs(app);
    access.findByLogin = async () => { throw new AppError('UNAVAILABLE', 'Cadastro de acesso indisponível.'); };
    expect((await request(app).get('/api/orders?number=100').set('Cookie', cookie)).status).toBe(503);
  });

  it('senha certa sem acesso ao SACP: 30 tentativas por IP+usuário -> 429, sem travar outro usuário do mesmo IP', async () => {
    const { app } = setup({ access: { ANA: { profile: 'Autorizador', granted: true } } });
    for (let attempt = 0; attempt < 30; attempt += 1) {
      expect((await request(app).post('/api/auth/login').set('Origin', ORIGIN).send({ NomeUsuario: 'bob', Senha: 'ok' })).status).toBe(403);
    }
    expect((await request(app).post('/api/auth/login').set('Origin', ORIGIN).send({ NomeUsuario: 'bob', Senha: 'ok' })).status).toBe(429);
    expect((await request(app).post('/api/auth/login').set('Origin', ORIGIN).send({ NomeUsuario: 'ana', Senha: 'ok' })).status).toBe(200);
  });

  it('login de Administrador devolve o papel administrador', async () => {
    const { app } = setup({ access: { ANA: { profile: 'Administrador', granted: true } } });
    const { res } = await loginAs(app);
    expect(res.body.user.role).toBe('administrador');
  });

  it('credenciais inválidas -> 401 INVALID_CREDENTIALS', async () => {
    const { app } = setup();
    const res = await request(app).post('/api/auth/login').set('Origin', ORIGIN).send({ NomeUsuario: 'ana', Senha: 'x' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('/api/orders sem cookie -> 401 SESSION_REQUIRED', async () => {
    const { app } = setup();
    const res = await request(app).get('/api/orders');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('SESSION_REQUIRED');
  });

  it('/api/orders autenticado (Administrador) -> 200', async () => {
    const { app } = setup({ access: { ANA: { profile: 'Autorizador', granted: true }, CARLA: { profile: 'Administrador', granted: true } } });
    const { cookie } = await loginAs(app, 'carla');
    const res = await request(app).get('/api/orders').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.weekStart).toBe('2026-01-05');
    expect(res.body).not.toHaveProperty('monthlyCount');
    expect(res.body.allDates).toBe(false);
    const byNumber = await request(app).get('/api/orders').query({ number: '3474' }).set('Cookie', cookie);
    expect(byNumber.body.allDates).toBe(true);
  });

  it('/api/orders com período: aplica o período validado; inválido ou incompleto -> 400', async () => {
    const { app } = setup({ access: { ANA: { profile: 'Autorizador', granted: true }, CARLA: { profile: 'Administrador', granted: true } } });
    const { cookie } = await loginAs(app, 'carla');
    const ok = await request(app).get('/api/orders').query({ from: '2026-11-01', to: '2026-11-30' }).set('Cookie', cookie);
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ from: '2026-11-01', to: '2026-11-30', allDates: false });
    const week = await request(app).get('/api/orders').set('Cookie', cookie);
    expect(week.body).toMatchObject({ from: '2026-01-05', to: '2026-01-07' });
    for (const query of [{ from: '2026-11-01' }, { to: '2026-11-30' }, { from: '2026-12-01', to: '2026-11-30' }, { from: '2025-01-01', to: '2026-11-30' }, { from: '01/11/2026', to: '2026-11-30' }]) {
      expect((await request(app).get('/api/orders').query(query).set('Cookie', cookie)).status).toBe(400);
    }
    // Com número o período é ignorado, mesmo inválido.
    const byNumber = await request(app).get('/api/orders').query({ number: '3474', from: '2026-12-01', to: '2026-11-30' }).set('Cookie', cookie);
    expect(byNumber.status).toBe(200);
    expect(byNumber.body.allDates).toBe(true);
    // Datas fora da faixa aceita.
    expect((await request(app).get('/api/orders').query({ from: '9999-12-31', to: '9999-12-31' }).set('Cookie', cookie)).status).toBe(400);
  });

  it('Autorizador: só busca por número; sem número (lista da semana ou período) -> 400', async () => {
    const { app } = setup();
    const { cookie } = await loginAs(app);
    for (const query of [{}, { from: '2026-11-01', to: '2026-11-30' }, { representative: 'joao' }, { client: 'acme' }]) {
      const res = await request(app).get('/api/orders').query(query).set('Cookie', cookie);
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Informe o número do pedido.', code: 'VALIDATION_ERROR' });
    }
    const byNumber = await request(app).get('/api/orders').query({ number: '3474' }).set('Cookie', cookie);
    expect(byNumber.status).toBe(200);
    expect(byNumber.body.allDates).toBe(true);
    expect((await request(app).get('/api/orders/100/items').set('Cookie', cookie)).status).toBe(200);
  });

  it('perfil Consulta não acessa pedidos nem itens (403), só o relatório', async () => {
    const { app, reptec } = setup();
    reptec.reportRows.push(reportRow());
    const { cookie } = await loginAs(app, 'bob');
    for (const path of ['/api/orders', '/api/orders/100/items']) {
      const res = await request(app).get(path).set('Cookie', cookie);
      expect(res.status).toBe(403);
      expect(res.body).toEqual({ error: 'O perfil Consulta tem acesso apenas ao relatório de comissões.', code: 'FORBIDDEN' });
    }
    const report = await request(app).get('/api/reports/commissions').query({ from: '2026-12-01', to: '2026-12-11' }).set('Cookie', cookie);
    expect(report.status).toBe(200);
    expect(report.body.rows).toHaveLength(1);
    expect(report.body.limited).toBe(false);
  });

  it('Administrador também acessa o relatório; Autorizador não (403); outro site é recusado', async () => {
    const { app } = setup({ access: {
      CARLA: { profile: 'Administrador', granted: true },
      ANA: { profile: 'Autorizador', granted: true },
      BOB: { profile: 'Consulta', granted: true },
    } });
    const admin = await loginAs(app, 'carla');
    expect((await request(app).get('/api/reports/commissions').query({ from: '2026-12-01', to: '2026-12-11' }).set('Cookie', admin.cookie)).status).toBe(200);
    const authorizer = await loginAs(app, 'ana');
    for (const path of ['/api/reports/commissions', '/api/reports/commissions.xlsx']) {
      const res = await request(app).get(path).query({ from: '2026-12-01', to: '2026-12-11' }).set('Cookie', authorizer.cookie);
      expect(res.status).toBe(403);
      expect(res.body).toEqual({ error: 'O perfil Autorizador não tem acesso ao relatório de comissões.', code: 'FORBIDDEN' });
    }
    const { cookie } = await loginAs(app, 'bob');
    const cross = await request(app).get('/api/reports/commissions.xlsx').query({ from: '2026-12-01', to: '2026-12-11' })
      .set('Cookie', cookie).set('Sec-Fetch-Site', 'cross-site');
    expect(cross.status).toBe(403);
    expect(cross.body.code).toBe('ORIGIN_NOT_ALLOWED');
    const same = await request(app).get('/api/reports/commissions').query({ from: '2026-12-01', to: '2026-12-11' })
      .set('Cookie', cookie).set('Sec-Fetch-Site', 'same-origin');
    expect(same.status).toBe(200);
  });

  it('relatório tem limite de uso por usuário (429 com Retry-After)', async () => {
    const { app } = setup();
    const { cookie } = await loginAs(app, 'bob');
    const get = () => request(app).get('/api/reports/commissions').query({ from: '2026-12-01', to: '2026-12-11' }).set('Cookie', cookie);
    for (let i = 0; i < 60; i += 1) expect((await get()).status).toBe(200);
    const blocked = await get();
    expect(blocked.status).toBe(429);
    expect(blocked.headers['retry-after']).toBeDefined();
  });

  it('falha do banco no relatório vira 503 sem a mensagem do driver', async () => {
    const { app, reptec } = setup();
    reptec.listCommissionReport = async () => { throw Object.assign(new AppError('UNAVAILABLE', 'Relatório indisponível no momento. Tente novamente em instantes.'), { cause: new Error('Failed to connect to host:1433') }); };
    const { cookie } = await loginAs(app, 'bob');
    const res = await request(app).get('/api/reports/commissions').query({ from: '2026-12-01', to: '2026-12-11' }).set('Cookie', cookie);
    expect(res.status).toBe(503);
    expect(JSON.stringify(res.body)).not.toContain('1433');
  });

  it('relatório exige sessão e valida o período', async () => {
    const { app } = setup();
    expect((await request(app).get('/api/reports/commissions').query({ from: '2026-12-01', to: '2026-12-11' })).status).toBe(401);
    expect((await request(app).get('/api/reports/commissions.xlsx').query({ from: '2026-12-01', to: '2026-12-11' })).status).toBe(401);
    const { cookie } = await loginAs(app, 'bob');
    const res = await request(app).get('/api/reports/commissions').query({ from: '2026-12-11', to: '2026-12-01' }).set('Cookie', cookie);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('A data inicial deve ser igual ou anterior à data final.');
    const xlsx = await request(app).get('/api/reports/commissions.xlsx').query({ from: 'x', to: '2026-12-01' }).set('Cookie', cookie);
    expect(xlsx.status).toBe(400);
  });

  it('exporta o relatório em XLSX como anexo', async () => {
    const { app, reptec } = setup();
    reptec.reportRows.push(reportRow());
    const { cookie } = await loginAs(app, 'bob');
    const res = await request(app).get('/api/reports/commissions.xlsx').query({ from: '2026-12-01', to: '2026-12-11' })
      .set('Cookie', cookie).buffer(true).parse((r, done) => {
        const chunks: Buffer[] = [];
        r.on('data', (chunk: Buffer) => chunks.push(chunk));
        r.on('end', () => done(null, Buffer.concat(chunks)));
      });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(res.headers['content-disposition']).toBe('attachment; filename="comissoes_2026-12-01_a_2026-12-11.xlsx"');
    expect(res.headers['cache-control']).toContain('no-store');
    expect((res.body as Buffer).subarray(0, 4).toString('hex')).toBe('504b0304');
  });

  it('exportação acima do limite é recusada (nunca sai planilha incompleta)', async () => {
    const { app, reptec } = setup();
    for (let i = 0; i <= 5000; i += 1) reptec.reportRows.push(reportRow({ item_sequence: String(i) }));
    const { cookie } = await loginAs(app, 'bob');
    const res = await request(app).get('/api/reports/commissions.xlsx').query({ from: '2026-12-01', to: '2026-12-11' }).set('Cookie', cookie);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('O relatório passou de 5.000 itens. Reduza o período ou use os filtros para exportar.');
  });

  it('/api/orders com filtro grande -> 400', async () => {
    const { app } = setup();
    const { cookie } = await loginAs(app);
    const res = await request(app).get('/api/orders').query({ number: '1'.repeat(21) }).set('Cookie', cookie);
    expect(res.status).toBe(400);
  });

  it('/api/orders/12-34/items -> 400', async () => {
    const { app } = setup();
    const { cookie } = await loginAs(app);
    const res = await request(app).get('/api/orders/12-34/items').set('Cookie', cookie);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Número do pedido inválido.');
  });

  it('logout revoga a sessão', async () => {
    const { app } = setup();
    const { cookie } = await loginAs(app);
    const out = await request(app).post('/api/auth/logout').set('Origin', ORIGIN).set('Cookie', cookie);
    expect(out.status).toBe(204);
    expect((await request(app).get('/api/auth/me').set('Cookie', cookie)).status).toBe(401);
  });

  it('POST /api/authorizations: 201, senha errada 401 e 429 após 5 falhas', async () => {
    const { app } = setup();
    const { cookie } = await loginAs(app);
    const post = (body: object) => request(app).post('/api/authorizations').set('Origin', ORIGIN).set('Cookie', cookie).send(body);
    const ok = await post(payload());
    expect(ok.status).toBe(201);
    expect(ok.body).toEqual({ created: 1, replaced: 0 });

    for (let i = 0; i < 5; i++) {
      const bad = await post(payload({ confirmationPassword: 'errada' }));
      expect(bad.status).toBe(401);
      expect(bad.body.code).toBe('INVALID_CONFIRMATION_PASSWORD');
    }
    const blocked = await post(payload());
    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe('RATE_LIMITED');
    expect(blocked.headers['retry-after']).toBeDefined();
  });

  it('401 de identidade diferente -> IDENTITY_MISMATCH', async () => {
    // Sessão de ana, mas a reautenticação de "ana" no Cigam devolve outro Codigo.
    const session = createSessionManager({ secret: 'y'.repeat(40), ttlSeconds: 600, cookieSecure: false });
    const app = createApp({
      session,
      cigamAuth: fakeCigamAuth({ ana: { password: 'ok', user: { ...authorizerUser, Codigo: 99 } } }),
      cigam: fakeCigamRepo([eligibleItem('1')]),
      reptec: fakeReptecRepo(),
      access: fakeAccessRepo(),
      accessAdmin: fakeAccessAdminRepo(),
      cigamUsers: fakeCigamUserDirectory(),
      logger: silentLogger,
      healthCheck: async () => ({ reptec: 'ok', cigam: 'ok' }),
      appOrigin: ORIGIN,
      rateLimitCleanupMs: 0,
    });
    const { cookie } = session.issue({ id: '7', name: 'Ana', loginUsuario: 'ana', tipoAcesso: 'Ambos', role: 'autorizador' });
    const res = await request(app).post('/api/authorizations').set('Origin', ORIGIN)
      .set('Cookie', cookie.split(';')[0]).send(payload());
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('IDENTITY_MISMATCH');
  });

  it('10 POSTs paralelos com senha errada: no máximo 5 chamadas ao Cigam, o restante 429', async () => {
    const cigamAuth = fakeCigamAuth({ ana: { password: 'ok', user: authorizerUser } }, 30);
    const session = createSessionManager({ secret: 'y'.repeat(40), ttlSeconds: 600, cookieSecure: false });
    const app = createApp({
      session,
      cigamAuth,
      cigam: fakeCigamRepo([eligibleItem('1')]),
      reptec: fakeReptecRepo(),
      access: fakeAccessRepo(),
      accessAdmin: fakeAccessAdminRepo(),
      cigamUsers: fakeCigamUserDirectory(),
      logger: silentLogger,
      healthCheck: async () => ({ reptec: 'ok', cigam: 'ok' }),
      appOrigin: ORIGIN,
      rateLimitCleanupMs: 0,
    });
    const { cookie } = session.issue({ id: '7', name: 'Ana', loginUsuario: 'ana', tipoAcesso: 'Ambos', role: 'autorizador' });
    const results = await Promise.all(Array.from({ length: 10 }, () => request(app)
      .post('/api/authorizations').set('Origin', ORIGIN).set('Cookie', cookie.split(';')[0])
      .send(payload({ confirmationPassword: 'errada' }))));
    expect(cigamAuth.calls).toBeLessThanOrEqual(5);
    expect(results.filter((r) => r.status === 401)).toHaveLength(5);
    expect(results.filter((r) => r.status === 429)).toHaveLength(5);
  });

  it('login: sucessos não contam no limite por IP', async () => {
    const { app } = setup();
    for (let i = 0; i < 35; i++) expect((await loginAs(app)).res.status).toBe(200);
  });

  it('IDENTITY_MISMATCH não conta como falha de senha', async () => {
    const session = createSessionManager({ secret: 'y'.repeat(40), ttlSeconds: 600, cookieSecure: false });
    const app = createApp({
      session,
      cigamAuth: fakeCigamAuth({ ana: { password: 'ok', user: { ...authorizerUser, Codigo: 99 } } }),
      cigam: fakeCigamRepo([eligibleItem('1')]),
      reptec: fakeReptecRepo(),
      access: fakeAccessRepo(),
      accessAdmin: fakeAccessAdminRepo(),
      cigamUsers: fakeCigamUserDirectory(),
      logger: silentLogger,
      healthCheck: async () => ({ reptec: 'ok', cigam: 'ok' }),
      appOrigin: ORIGIN,
      rateLimitCleanupMs: 0,
    });
    const { cookie } = session.issue({ id: '7', name: 'Ana', loginUsuario: 'ana', tipoAcesso: 'Ambos', role: 'autorizador' });
    for (let i = 0; i < 7; i++) {
      const res = await request(app).post('/api/authorizations').set('Origin', ORIGIN)
        .set('Cookie', cookie.split(';')[0]).send(payload());
      expect(res.status).toBe(401);
    }
  });

  it('JSON inválido -> 400 e corpo grande -> 413', async () => {
    const { app } = setup();
    const bad = await request(app).post('/api/auth/login').set('Origin', ORIGIN)
      .set('Content-Type', 'application/json').send('{"NomeUsuario":');
    expect(bad.status).toBe(400);
    expect(bad.body.code).toBe('VALIDATION_ERROR');
    const big = await request(app).post('/api/auth/login').set('Origin', ORIGIN)
      .send({ NomeUsuario: 'ana', Senha: 'x'.repeat(70 * 1024) });
    expect(big.status).toBe(413);
  });

  it('login sem CIGAM_LOGIN_URL -> 503', async () => {
    const session = createSessionManager({ secret: 'y'.repeat(40), ttlSeconds: 600, cookieSecure: false });
    const app = createApp({
      session,
      cigamAuth: createCigamAuthClient({ timeoutMs: 1000 }),
      cigam: fakeCigamRepo(),
      reptec: fakeReptecRepo(),
      access: fakeAccessRepo(),
      accessAdmin: fakeAccessAdminRepo(),
      cigamUsers: fakeCigamUserDirectory(),
      logger: silentLogger,
      healthCheck: async () => ({ reptec: 'ok', cigam: 'ok' }),
      appOrigin: ORIGIN,
      rateLimitCleanupMs: 0,
    });
    const res = await request(app).post('/api/auth/login').set('Origin', ORIGIN).send({ NomeUsuario: 'ana', Senha: 'ok' });
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('SERVICE_UNAVAILABLE');
  });

  it('409 traz replacements e code REPLACEMENT_REQUIRED', async () => {
    const { app } = setup({ existing: { '1': 1 } });
    const { cookie } = await loginAs(app);
    const res = await request(app).post('/api/authorizations').set('Origin', ORIGIN).set('Cookie', cookie).send(payload());
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('REPLACEMENT_REQUIRED');
    expect(res.body.replacements[0]).toMatchObject({ lineSequence: '1', previousPercent: 1, requestedPercent: 2.5 });
  });

  it('consulta não pode autorizar -> 403', async () => {
    const { app } = setup();
    const { cookie } = await loginAs(app, 'bob');
    const res = await request(app).post('/api/authorizations').set('Origin', ORIGIN).set('Cookie', cookie).send(payload());
    expect(res.status).toBe(403);
  });

  it('429 no login após 5 falhas do mesmo IP+usuário', async () => {
    const { app } = setup();
    const attempt = (senha: string) => request(app).post('/api/auth/login').set('Origin', ORIGIN)
      .send({ NomeUsuario: 'ana', Senha: senha });
    for (let i = 0; i < 5; i++) expect((await attempt('x')).status).toBe(401);
    const res = await attempt('ok');
    expect(res.status).toBe(429);
    expect(res.body).toMatchObject({ error: 'Muitas tentativas. Tente novamente em alguns minutos.', code: 'RATE_LIMITED' });
    expect(res.headers['retry-after']).toBeDefined();
  });

  it('headers de segurança e X-Request-Id', async () => {
    const { app } = setup();
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['content-security-policy']).toBe("default-src 'none'; frame-ancestors 'none'");
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('http /api/admin', () => {
  const adminAccess = {
    CARLA: { profile: 'Administrador', granted: true },
    ANA: { profile: 'Autorizador', granted: true },
    BOB: { profile: 'Consulta', granted: true },
  };
  const post = (app: ReturnType<typeof setup>['app'], cookie: string, body: object) =>
    request(app).post('/api/admin/users').set('Origin', ORIGIN).set('Cookie', cookie).send(body);
  const patch = (app: ReturnType<typeof setup>['app'], cookie: string, login: string, body: object) =>
    request(app).patch(`/api/admin/users/${login}`).set('Origin', ORIGIN).set('Cookie', cookie).send(body);

  it('sem sessão -> 401; autorizador e consulta -> 403 em todas as rotas', async () => {
    const { app } = setup({ access: adminAccess });
    for (const [method, url] of [['get', '/api/admin/users'], ['get', '/api/admin/profiles'], ['get', '/api/admin/people?name=maria']] as const) {
      expect((await request(app)[method](url)).status).toBe(401);
      for (const who of ['ana', 'bob']) {
        const { cookie } = await loginAs(app, who);
        const res = await request(app)[method](url).set('Cookie', cookie);
        expect(res.status).toBe(403);
        expect(res.body).toEqual({ error: 'Apenas administradores do SACP podem gerenciar usuários.', code: 'FORBIDDEN' });
      }
    }
    const { cookie } = await loginAs(app, 'ana');
    expect((await post(app, cookie, { login: 'x', name: 'Fulano Tal', profile: 'Consulta' })).status).toBe(403);
    expect((await patch(app, cookie, 'BOB', { active: false })).status).toBe(403);
    expect((await request(app).post('/api/admin/users').send({})).status).toBe(403);
  });

  it('POST e PATCH sem Origin -> 403 ORIGIN_NOT_ALLOWED', async () => {
    const { app } = setup({ access: adminAccess });
    const { cookie } = await loginAs(app, 'carla');
    const a = await request(app).post('/api/admin/users').set('Cookie', cookie).send({ login: 'x', name: 'Fulano Tal', profile: 'Consulta' });
    const b = await request(app).patch('/api/admin/users/BOB').set('Cookie', cookie).send({ active: false });
    for (const res of [a, b]) {
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('ORIGIN_NOT_ALLOWED');
    }
  });

  it('GET users, profiles e people para o administrador', async () => {
    const { app } = setup({ access: adminAccess, people: [{ name: 'Maria Souza', projects: ['OUTRO'] }] });
    const { cookie } = await loginAs(app, 'carla');
    const users = await request(app).get('/api/admin/users').set('Cookie', cookie);
    expect(users.status).toBe(200);
    expect(users.body.users.map((u: { login: string; isSelf: boolean }) => [u.login, u.isSelf]))
      .toEqual([['ANA', false], ['BOB', false], ['CARLA', true]]);
    expect(users.body.users[0]).toMatchObject({ profile: 'Autorizador', level: 2, active: true, personActive: true, granted: true, note: null, updatedAt: null });

    const profiles = await request(app).get('/api/admin/profiles').set('Cookie', cookie);
    expect(profiles.body.profiles.map((p: { name: string; grantable: boolean }) => [p.name, p.grantable]))
      .toEqual([['Consulta', true], ['Autorizador', true], ['Administrador', true]]);

    const people = await request(app).get('/api/admin/people').query({ name: 'souza' }).set('Cookie', cookie);
    expect(people.body.people).toEqual([{ personId: 4, name: 'Maria Souza', active: true, loginInProject: null, projects: ['OUTRO'] }]);
    const short = await request(app).get('/api/admin/people').query({ name: 'ma' }).set('Cookie', cookie);
    expect(short.status).toBe(400);
    expect((await request(app).get('/api/admin/people').set('Cookie', cookie)).status).toBe(400);
  });

  it('POST cria usuário (201), valida corpo (400) e trata duplicidade (409)', async () => {
    const { app } = setup({ access: adminAccess });
    const { cookie } = await loginAs(app, 'carla');
    const ok = await post(app, cookie, { login: 'novo.user', name: 'Novo Usuário', profile: 'Consulta', note: 'chamado 1' });
    expect(ok.status).toBe(201);
    expect(ok.body.user).toMatchObject({ login: 'NOVO.USER', name: 'NOVO USUÁRIO', profile: 'Consulta', createdBy: 'CARLA', isSelf: false, note: 'chamado 1' });

    const bad = await post(app, cookie, { login: 'a b', name: 'Novo Usuário', profile: 'Consulta' });
    expect(bad.status).toBe(400);
    expect(bad.body).toEqual({ error: 'Dados inválidos. Revise as informações.', code: 'VALIDATION_ERROR' });

    const dup = await post(app, cookie, { login: 'NOVO.USER', name: 'Outra Pessoa', profile: 'Consulta' });
    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe('LOGIN_EXISTS');

    const profile = await post(app, cookie, { login: 'outro', name: 'Outra Pessoa', profile: 'Nao existe' });
    expect(profile.status).toBe(400);
    expect(profile.body.code).toBe('INVALID_PROFILE');
  });

  it('homônimo: 409 PERSON_CONFIRMATION_REQUIRED com candidates; confirmar com personId funciona', async () => {
    const { app } = setup({ access: adminAccess, people: [{ name: 'Maria Souza', projects: ['OUTRO'] }] });
    const { cookie } = await loginAs(app, 'carla');
    const first = await post(app, cookie, { login: 'msouza', name: 'Maria Souza', profile: 'Consulta' });
    expect(first.status).toBe(409);
    expect(first.body).toMatchObject({
      code: 'PERSON_CONFIRMATION_REQUIRED',
      error: 'Já existe uma pessoa com esse nome. Confirme se é a mesma pessoa.',
      candidates: [{ personId: 4, name: 'Maria Souza', active: true, loginInProject: null, projects: ['OUTRO'] }],
    });
    const confirmed = await post(app, cookie, { login: 'msouza', personId: 4, profile: 'Consulta' });
    expect(confirmed.status).toBe(201);
    expect(confirmed.body.user.personId).toBe(4);
    const again = await post(app, cookie, { login: 'msouza2', personId: 4, profile: 'Consulta' });
    expect(again.body.code).toBe('PERSON_ALREADY_IN_PROJECT');
  });

  it('PATCH altera perfil/situação; self, inexistente, sem mudança e nível respeitam o contrato', async () => {
    const { app } = setup({ access: adminAccess });
    const { cookie } = await loginAs(app, 'carla');
    const ok = await patch(app, cookie, 'bob', { profile: 'Autorizador', note: 'promovido' });
    expect(ok.status).toBe(200);
    expect(ok.body.user).toMatchObject({ login: 'BOB', profile: 'Autorizador', level: 2, note: 'promovido', updatedBy: 'CARLA' });
    expect((await patch(app, cookie, 'CARLA', { active: false })).body.code).toBe('SELF_CHANGE_NOT_ALLOWED');
    const missing = await patch(app, cookie, 'ZECA', { active: false });
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ error: 'Usuário não encontrado no SACP.', code: 'USER_NOT_FOUND' });
    expect((await patch(app, cookie, 'bob', { profile: 'Autorizador' })).body.code).toBe('NO_CHANGE');
    expect((await patch(app, cookie, 'bob', {})).status).toBe(400);
  });

  it('desativar ou rebaixar reflete na hora na sessão do alvo (cache de papel invalidado)', async () => {
    const { app } = setup({ access: adminAccess });
    const admin = await loginAs(app, 'carla');
    const ana = await loginAs(app, 'ana');
    expect((await request(app).get('/api/orders?number=100').set('Cookie', ana.cookie)).status).toBe(200);

    expect((await patch(app, admin.cookie, 'ANA', { profile: 'Consulta' })).status).toBe(200);
    expect((await request(app).get('/api/auth/me').set('Cookie', ana.cookie)).body.user.role).toBe('consulta');

    expect((await patch(app, admin.cookie, 'ANA', { active: false })).status).toBe(200);
    const revoked = await request(app).get('/api/orders?number=100').set('Cookie', ana.cookie);
    expect(revoked.status).toBe(401);
    expect(revoked.body.reason).toBe('ACCESS_REVOKED');
  });

  it('forget é chamado com cache longo: rebaixamento vale na próxima requisição', async () => {
    const access = fakeAccessRepo({ ...adminAccess });
    const accessAdmin = fakeAccessAdminRepo({ access });
    const session = createSessionManager({ secret: 'y'.repeat(40), ttlSeconds: 600, cookieSecure: false });
    const app = createApp({
      session,
      cigamAuth: fakeCigamAuth({}),
      cigam: fakeCigamRepo(),
      reptec: fakeReptecRepo(),
      access,
      accessAdmin,
      cigamUsers: fakeCigamUserDirectory(),
      logger: silentLogger,
      healthCheck: async () => ({ reptec: 'ok', cigam: 'ok' }),
      appOrigin: ORIGIN,
      rateLimitCleanupMs: 0,
      accessCacheMs: 3_600_000,
    });
    const cookieFor = (id: string, name: string, loginUsuario: string, role: 'administrador' | 'autorizador') =>
      session.issue({ id, name, loginUsuario, tipoAcesso: 'Ambos', role }).cookie.split(';')[0];
    const admin = cookieFor('9', 'Carla', 'carla', 'administrador');
    const ana = cookieFor('7', 'Ana', 'ana', 'autorizador');
    expect((await request(app).get('/api/auth/me').set('Cookie', ana)).body.user.role).toBe('autorizador');
    expect((await patch(app, admin, 'ANA', { profile: 'Consulta' })).status).toBe(200);
    expect((await request(app).get('/api/auth/me').set('Cookie', ana)).body.user.role).toBe('consulta');
  });

  it('cadastro indisponível -> 503 SERVICE_UNAVAILABLE', async () => {
    const { app, accessAdmin } = setup({ access: adminAccess });
    const { cookie } = await loginAs(app, 'carla');
    accessAdmin.listUsers = async () => { throw new AppError('UNAVAILABLE', 'Cadastro de acesso indisponível. Tente novamente em instantes.'); };
    const res = await request(app).get('/api/admin/users').set('Cookie', cookie);
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('SERVICE_UNAVAILABLE');
  });

  function capture() {
    const events: Array<{ level: string; event: string; fields?: Record<string, unknown> }> = [];
    const logger: Logger = {
      info: (event, fields) => events.push({ level: 'info', event, fields }),
      warn: (event, fields) => events.push({ level: 'warn', event, fields }),
      error: (event, fields) => events.push({ level: 'error', event, fields }),
    };
    return { events, logger };
  }

  it('audita negações em admin.denied (sem corpo, nome ou observação) e normaliza o ator', async () => {
    const { events, logger } = capture();
    const { app, accessAdmin } = setup({ access: adminAccess, logger });
    const seen: string[] = [];
    const original = accessAdmin.listUsers.bind(accessAdmin);
    accessAdmin.listUsers = async (actor) => { seen.push(actor); return original(actor); };
    const admin = await loginAs(app, 'carla');
    await request(app).get('/api/admin/users').set('Cookie', admin.cookie);
    expect(seen).toEqual(['CARLA']);

    await patch(app, admin.cookie, 'zeca', { active: false, note: 'segredo' });
    await post(app, admin.cookie, { login: 'ana', name: 'Nome Sigiloso', profile: 'Consulta', note: 'obs sigilosa' });
    const ana = await loginAs(app, 'ana');
    await request(app).get('/api/admin/users').set('Cookie', ana.cookie);

    const denied = events.filter((e) => e.event === 'admin.denied').map((e) => e.fields);
    expect(denied).toEqual([
      expect.objectContaining({ actor: 'CARLA', route: 'PATCH /api/admin/users/:login', target: 'ZECA', publicCode: 'USER_NOT_FOUND' }),
      expect.objectContaining({ actor: 'CARLA', route: 'POST /api/admin/users', target: 'ANA', publicCode: 'LOGIN_EXISTS' }),
      expect.objectContaining({ actor: 'ANA', route: 'GET /api/admin/users', publicCode: 'FORBIDDEN' }),
    ]);
    const text = JSON.stringify(events);
    for (const secret of ['segredo', 'Nome Sigiloso', 'obs sigilosa']) expect(text).not.toContain(secret);
    expect(denied.every((fields) => typeof fields?.requestId === 'string')).toBe(true);
  });

  it('GET /admin/people limita por ator: 60 por janela, depois 429 RATE_LIMITED', async () => {
    const { app } = setup({ access: adminAccess });
    const { cookie } = await loginAs(app, 'carla');
    for (let i = 0; i < 60; i++) {
      expect((await request(app).get('/api/admin/people').query({ name: 'maria' }).set('Cookie', cookie)).status).toBe(200);
    }
    const blocked = await request(app).get('/api/admin/people').query({ name: 'maria' }).set('Cookie', cookie);
    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe('RATE_LIMITED');
    expect(blocked.headers['retry-after']).toBeDefined();
  });

  it('GET /admin/cigam-users: 403 não-admin, 400 q curto, sucesso com registered/validLogin', async () => {
    const { app } = setup({
      access: adminAccess,
      cigamUsers: ['carla', 'ana', { login: 'ana.nova', name: 'Ana Nova' }, { login: 'ana nova2', name: 'Ana Fora' }],
    });
    const ana = await loginAs(app, 'ana');
    expect((await request(app).get('/api/admin/cigam-users').query({ q: 'ana' }).set('Cookie', ana.cookie)).status).toBe(403);
    expect((await request(app).get('/api/admin/cigam-users').query({ q: 'ana' })).status).toBe(401);

    const { cookie } = await loginAs(app, 'carla');
    const short = await request(app).get('/api/admin/cigam-users').query({ q: 'a' }).set('Cookie', cookie);
    expect(short.status).toBe(400);
    expect(short.body).toEqual({ error: 'Informe ao menos 2 letras do login ou do nome.', code: 'VALIDATION_ERROR' });

    const res = await request(app).get('/api/admin/cigam-users').query({ q: 'ana' }).set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.users).toEqual([
      { code: '002', login: 'ANA', name: 'ANA', registered: true, validLogin: true },
      { code: '004', login: 'ANA NOVA2', name: 'Ana Fora', registered: false, validLogin: false },
      { code: '003', login: 'ANA.NOVA', name: 'Ana Nova', registered: false, validLogin: true },
    ]);
    expect(JSON.stringify(res.body)).not.toMatch(/senha/i);
  });

  it('GET /admin/cigam-users: 429 após 60 buscas e 503 com Cigam indisponível', async () => {
    const { app, cigamUsers } = setup({ access: adminAccess });
    const { cookie } = await loginAs(app, 'carla');
    cigamUsers.searchUsers = async () => { throw new AppError('UNAVAILABLE', 'Cigam indisponível. Tente novamente em instantes.'); };
    const down = await request(app).get('/api/admin/cigam-users').query({ q: 'ana' }).set('Cookie', cookie);
    expect(down.status).toBe(503);
    expect(down.body).toEqual({ error: 'Cigam indisponível. Tente novamente em instantes.', code: 'SERVICE_UNAVAILABLE' });
    cigamUsers.searchUsers = async () => [];
    for (let i = 1; i < 60; i++) {
      expect((await request(app).get('/api/admin/cigam-users').query({ q: 'ana' }).set('Cookie', cookie)).status).toBe(200);
    }
    const blocked = await request(app).get('/api/admin/cigam-users').query({ q: 'ana' }).set('Cookie', cookie);
    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe('RATE_LIMITED');
  });

  it('POST /admin/users confere o login no Cigam: inexistente 400, indisponível 503, existente 201', async () => {
    const { app, cigamUsers } = setup({ access: adminAccess });
    const { cookie } = await loginAs(app, 'carla');
    const missing = await post(app, cookie, { login: 'fantasma', name: 'Fulano Tal', profile: 'Consulta' });
    expect(missing.status).toBe(400);
    expect(missing.body).toEqual({ error: 'Login não encontrado no Cigam. Escolha o usuário na busca.', code: 'CIGAM_USER_NOT_FOUND' });
    const original = cigamUsers.findUserByLogin.bind(cigamUsers);
    cigamUsers.findUserByLogin = async () => { throw new AppError('UNAVAILABLE', 'Cigam indisponível. Tente novamente em instantes.'); };
    expect((await post(app, cookie, { login: 'outro', name: 'Fulano Tal', profile: 'Consulta' })).status).toBe(503);
    cigamUsers.findUserByLogin = original;
    expect((await post(app, cookie, { login: 'outro', name: 'Fulano Tal', profile: 'Consulta' })).status).toBe(201);
  });
});


describe('http sessão x mudança de acesso', () => {
  const T0 = 1_800_000_000_000;
  function build(changedAt: number | null) {
    const access = fakeAccessRepo({ ANA: { profile: 'Autorizador', granted: true, changedAt } });
    const session = createSessionManager({ secret: 'y'.repeat(40), ttlSeconds: 600, cookieSecure: false, now: () => T0 });
    const app = createApp({
      session,
      cigamAuth: fakeCigamAuth({}),
      cigam: fakeCigamRepo(),
      reptec: fakeReptecRepo(),
      access,
      accessAdmin: fakeAccessAdminRepo({ access }),
      cigamUsers: fakeCigamUserDirectory(),
      logger: silentLogger,
      healthCheck: async () => ({ reptec: 'ok', cigam: 'ok' }),
      appOrigin: ORIGIN,
      rateLimitCleanupMs: 0,
      accessCacheMs: 0,
    });
    const cookie = session.issue({ id: '7', name: 'Ana', loginUsuario: 'ana', tipoAcesso: 'Ambos', role: 'autorizador' }).cookie.split(';')[0];
    return { app, cookie, access };
  }

  it('acesso alterado depois da emissão (além da tolerância de 30 s) -> 401 ACCESS_CHANGED e cookie limpo', async () => {
    const { app, cookie, access } = build(T0 + 31_000);
    const res = await request(app).get('/api/orders?number=100').set('Cookie', cookie);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Seu acesso ao SACP foi alterado. Entre novamente.', code: 'SESSION_REQUIRED', reason: 'ACCESS_CHANGED' });
    expect(res.headers['set-cookie'][0]).toMatch(/sacp_session=;/);
    // A sessão foi revogada: nem desfazer o marco a ressuscita.
    access.records.ANA = { profile: 'Autorizador', granted: true, changedAt: null };
    expect((await request(app).get('/api/orders?number=100').set('Cookie', cookie)).status).toBe(401);
  });

  it('desativar e reativar o usuário invalida a sessão antiga', async () => {
    const { app, cookie, access } = build(null);
    expect((await request(app).get('/api/orders?number=100').set('Cookie', cookie)).status).toBe(200);
    access.records.ANA = { profile: 'Autorizador', granted: true, changedAt: T0 + 3_600_000 };
    expect((await request(app).get('/api/orders?number=100').set('Cookie', cookie)).body.reason).toBe('ACCESS_CHANGED');
  });

  it('marco anterior à sessão ou dentro da tolerância -> 200', async () => {
    for (const changedAt of [T0 - 3_600_000, T0, T0 + 30_000, null]) {
      const { app, cookie } = build(changedAt);
      expect((await request(app).get('/api/orders?number=100').set('Cookie', cookie)).status).toBe(200);
    }
  });

  describe('link público da linha autorizada (sem login)', () => {
    async function authorizeWithLink(logger: Logger = silentLogger) {
      const ctx = setup({ followup: { publicBaseUrl: 'https://sacp.example' }, logger });
      const { cookie } = await loginAs(ctx.app);
      await request(ctx.app).post('/api/authorizations').set('Origin', ORIGIN).set('Cookie', cookie).send(payload()).expect(201);
      const token = ctx.reptec.events[0].event.link.split('#')[1];
      return { ...ctx, token };
    }

    it('token válido mostra só a linha, sem sessão, com cabeçalhos de não indexar e não guardar', async () => {
      const { app, token } = await authorizeWithLink();
      const res = await request(app).post('/api/public/commission-view').send({ token }).expect(200);
      expect(res.body).toMatchObject({ orderNumber: '100', itemSequence: '1', percent: 2.5, previousPercent: null, responsibleName: 'Ana' });
      expect(res.body).not.toHaveProperty('responsibleUserId');
      expect(res.headers['cache-control']).toBe('no-store');
      expect(res.headers['x-robots-tag']).toBe('noindex, nofollow');
      expect(res.headers['referrer-policy']).toBe('no-referrer');
    });

    it('token malformado, inexistente ou revogado -> mesmo 404 genérico', async () => {
      const { app, reptec, token } = await authorizeWithLink();
      const other = 'A'.repeat(43);
      for (const body of [{}, { token: 'curto' }, { token: other }, { token: 123 }]) {
        const res = await request(app).post('/api/public/commission-view').send(body).expect(404);
        expect(res.body).toEqual({ error: 'Link inválido ou indisponível.', code: 'NOT_FOUND' });
      }
      reptec.events[0].revoked = true;
      await request(app).post('/api/public/commission-view').send({ token }).expect(404);
    });

    it('acompanhamento desligado: rota responde o mesmo 404 sem consultar o banco', async () => {
      const { app, reptec } = setup();
      let lookups = 0;
      reptec.findPublicView = async () => { lookups += 1; return null; };
      const res = await request(app).post('/api/public/commission-view').send({ token: 'A'.repeat(43) }).expect(404);
      expect(res.body.code).toBe('NOT_FOUND');
      expect(lookups).toBe(0);
    });

    it('link de comissão substituída informa quando foi substituída', async () => {
      const { app, reptec, token } = await authorizeWithLink();
      const { cookie } = await loginAs(app);
      await request(app).post('/api/authorizations').set('Origin', ORIGIN).set('Cookie', cookie)
        .send(payload({ confirmReplacement: true, entries: [{ orderNumber: '100', lineSequence: '1', percent: 3 }] })).expect(201);
      const old = await request(app).post('/api/public/commission-view').send({ token }).expect(200);
      expect(old.body.supersededAt).toBe(reptec.events[1].snapshot.confirmedAt.toISOString());
      const latest = reptec.events[1].event.link.split('#')[1];
      const current = await request(app).post('/api/public/commission-view').send({ token: latest }).expect(200);
      expect(current.body).toMatchObject({ percent: 3, previousPercent: 2.5, supersededAt: null });
    });

    it('tokens inválidos de um IP não bloqueiam antes de 30; depois disso, 429', async () => {
      const { app, token } = await authorizeWithLink();
      for (let i = 0; i < 29; i += 1) await request(app).post('/api/public/commission-view').send({ token: 'B'.repeat(43) }).expect(404);
      for (let i = 0; i < 5; i += 1) await request(app).post('/api/public/commission-view').send({ token }).expect(200);
      await request(app).post('/api/public/commission-view').send({ token: 'B'.repeat(43) }).expect(404);
      await request(app).post('/api/public/commission-view').send({ token }).expect(429);
    });

    it('limite por IP (429) e o token nunca vai para o log', async () => {
      const lines: string[] = [];
      const logger: Logger = {
        info: (event, fields) => lines.push(JSON.stringify({ event, ...fields })),
        warn: (event, fields) => lines.push(JSON.stringify({ event, ...fields })),
        error: (event, fields) => lines.push(JSON.stringify({ event, ...fields })),
      };
      const { app, token } = await authorizeWithLink(logger);
      for (let i = 0; i < 60; i += 1) await request(app).post('/api/public/commission-view').send({ token: i % 2 ? token : 'B'.repeat(43) });
      const res = await request(app).post('/api/public/commission-view').send({ token }).expect(429);
      expect(res.headers['retry-after']).toBeDefined();
      expect(lines.join('\n')).not.toContain(token);
    });
  });
});
