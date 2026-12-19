import { createHash } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import type { RoleChecker } from '../application/access.js';
import { authorizeItems, type AuthorizeDeps } from '../application/authorizeItems.js';
import { commissionReportFileName, commissionReportSheet, getCommissionReport, REPORT_TOO_LARGE_MESSAGE } from '../application/commissionReport.js';
import { currentUser } from '../application/currentUser.js';
import { AppError } from '../application/errors.js';
import { getOrderItems } from '../application/getOrderItems.js';
import { listOrders } from '../application/listOrders.js';
import { login } from '../application/login.js';
import { getPublicCommissionView, PUBLIC_LINK_NOT_FOUND_MESSAGE } from '../application/publicCommissionView.js';
import type { AccessAdminRepository, AuthDeps, CigamUserDirectory, CigamRepository, Logger, ReptecRepository, SessionManager } from '../application/ports.js';
import { canBrowseOrders, publicUser } from '../domain/roles.js';
import { createAdminRouter } from './adminRoutes.js';
import { buildXlsx, XLSX_CONTENT_TYPE } from '../infra/xlsx.js';
import { authorizer, createAuth, createCheckOrigin, orderReader, reportReader, sameSiteOnly } from './middlewares.js';
import { normalizeIp, type RateLimiter } from './rateLimit.js';
import './types.js';

export interface RouterDeps extends AuthDeps {
  session: SessionManager;
  /** Revalida o acesso no cadastro a cada requisição autenticada (cache curto). */
  checkRole: RoleChecker;
  cigam: CigamRepository;
  reptec: ReptecRepository;
  /** Gestão de usuários do SACP no cadastro central (rotas /admin). */
  accessAdmin: AccessAdminRepository;
  /** Usuários do Cigam (GEUSUARI) para escolher e conferir o login no cadastro. */
  cigamUsers: CigamUserDirectory;
  logger: Logger;
  appOrigin?: string;
  /** Acompanhamento no Cigam ligado: autorizações geram histórico, link público e fila de envio. */
  followup?: { publicBaseUrl: string };
  healthCheck: () => Promise<{ reptec: 'ok' | 'unavailable'; cigam: 'ok' | 'unavailable' }>;
  limiters: {
    loginIpFailures: RateLimiter; // por IP (somente falhas de credencial)
    loginFailures: RateLimiter; // por IP + usuário (somente falhas de credencial)
    loginDeniedIp: RateLimiter; // por IP + usuário: senha Cigam certa, mas sem acesso ao SACP (ACCESS_DENIED)
    confirmUserFailures: RateLimiter; // por usuário (falhas de senha de confirmação)
    confirmIpFailures: RateLimiter; // por IP em POST /api/authorizations
    adminPeople: RateLimiter; // por ator em GET /api/admin/people
    adminCigamUsers: RateLimiter; // por ator em GET /api/admin/cigam-users
    reports: RateLimiter; // por usuário nas rotas /api/reports (tela e XLSX)
    publicLinks: RateLimiter; // por IP em POST /api/public/commission-view (sem login): teto de uso
    publicLinkFailures: RateLimiter; // por IP: só tokens inválidos/inexistentes/revogados
  };
}

const TOO_MANY = 'Muitas tentativas. Tente novamente em alguns minutos.';

function tooMany(res: Response, retryAfter: number) {
  res.set('Retry-After', String(retryAfter)).status(429).json({ error: TOO_MANY, code: 'RATE_LIMITED' });
}

function clientIp(req: Request): string {
  return normalizeIp(req.ip ?? req.socket.remoteAddress);
}

/** Hash curto para correlacionar tentativas sem registrar o texto digitado (pode ser uma senha colada). */
function shortHash(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 12);
}

function queryString(value: unknown): unknown {
  return typeof value === 'string' ? value : '';
}

/**
 * Reserva uma tentativa em cada limitador ANTES do await (checagem e reserva são síncronas,
 * então requisições concorrentes não ultrapassam o limite). Se o resultado não for uma falha
 * contabilizada, a reserva é devolvida.
 */
async function withReservation<T>(
  limiters: RateLimiter[],
  keys: string[],
  isCountedFailure: (error: unknown) => boolean,
  work: () => Promise<T>,
  onSuccess: () => void,
): Promise<T> {
  limiters.forEach((limiter, index) => limiter.record(keys[index]));
  const release = () => limiters.forEach((limiter, index) => limiter.release(keys[index]));
  try {
    const result = await work();
    release();
    onSuccess();
    return result;
  } catch (error) {
    if (!isCountedFailure(error)) release();
    throw error;
  }
}

const isLoginFailure = (error: unknown) => error instanceof AppError && error.publicCode === 'INVALID_CREDENTIALS';
const isAccessDenied = (error: unknown) => error instanceof AppError && error.publicCode === 'ACCESS_DENIED';
const isConfirmFailure = (error: unknown) => error instanceof AppError
  && (error.publicCode === 'INVALID_CONFIRMATION_PASSWORD' || error.code === 'UPSTREAM');

export function createApiRouter(deps: RouterDeps): Router {
  const router = Router();
  const auth = createAuth(deps.session, deps.checkRole);
  const checkOrigin = createCheckOrigin(deps.appOrigin);
  const { loginIpFailures, loginFailures, loginDeniedIp, confirmUserFailures, confirmIpFailures } = deps.limiters;
  const authorizeDeps: AuthorizeDeps = deps;

  router.get('/health', async (_req, res) => {
    const databases = await deps.healthCheck();
    const healthy = databases.reptec === 'ok' && databases.cigam === 'ok';
    res.status(healthy ? 200 : 503).json({ status: healthy ? 'ok' : 'degraded', databases });
  });

  // Link público da linha autorizada (sem login), aberto pelo acompanhamento do Cigam.
  // O token vem no corpo (nunca na URL, que iria para logs e Referer) e não é registrado em log.
  // Com o acompanhamento desligado, a rota responde o mesmo 404 sem consultar o banco
  // (desligar a chave também é o interruptor de emergência dos links).
  router.post('/public/commission-view', async (req, res) => {
    res.set('X-Robots-Tag', 'noindex, nofollow');
    if (!deps.followup) throw new AppError('NOT_FOUND', PUBLIC_LINK_NOT_FOUND_MESSAGE);
    const ip = clientIp(req);
    const { publicLinks, publicLinkFailures } = deps.limiters;
    const blockedFor = Math.max(publicLinks.retryAfterSeconds(ip), publicLinkFailures.retryAfterSeconds(ip));
    if (blockedFor) {
      deps.logger.warn('public_link.rate_limited', { requestId: req.requestId, ip });
      return tooMany(res, blockedFor);
    }
    const isNotFound = (error: unknown) => error instanceof AppError && error.code === 'NOT_FOUND';
    try {
      // Tokens inválidos contam no limite de falhas (reservado antes da consulta); os válidos, só no teto de uso.
      publicLinks.record(ip);
      const view = await withReservation([publicLinkFailures], [ip], isNotFound, () => getPublicCommissionView(deps, req.body), () => undefined);
      return void res.json(view);
    } catch (error) {
      if (isNotFound(error)) deps.logger.warn('public_link.not_found', { requestId: req.requestId, ip });
      throw error;
    }
  });

  router.post('/auth/login', checkOrigin, async (req, res) => {
    const ip = clientIp(req);
    const rawName = (req.body as { NomeUsuario?: unknown } | undefined)?.NomeUsuario;
    const userHash = shortHash(typeof rawName === 'string' ? rawName.trim().toLowerCase() : '');
    const failureKey = `${ip}|${userHash}`;

    const blockedFor = Math.max(
      loginIpFailures.retryAfterSeconds(ip),
      loginFailures.retryAfterSeconds(failureKey),
      loginDeniedIp.retryAfterSeconds(failureKey),
    );
    if (blockedFor) {
      deps.logger.warn('login.rate_limited', { requestId: req.requestId, userHash, ip });
      return tooMany(res, blockedFor);
    }

    try {
      const user = await withReservation(
        [loginIpFailures, loginFailures],
        [ip, failureKey],
        isLoginFailure,
        () => login(deps, req.body),
        () => loginFailures.reset(failureKey),
      );
      deps.checkRole.remember(user.loginUsuario, user.role);
      const { cookie } = deps.session.issue(user);
      res.setHeader('Set-Cookie', cookie);
      deps.logger.info('login.success', { requestId: req.requestId, user: user.loginUsuario, ip });
      return void res.json({ user: publicUser(user) });
    } catch (error) {
      if (isLoginFailure(error)) deps.logger.warn('login.failure', { requestId: req.requestId, userHash, ip });
      if (isAccessDenied(error)) {
        loginDeniedIp.record(failureKey);
        deps.logger.warn('login.access_denied', { requestId: req.requestId, userHash, ip });
      }
      throw error;
    }
  });

  router.get('/auth/me', auth, (req, res) => {
    res.json(currentUser(req.user!));
  });

  router.post('/auth/logout', checkOrigin, (req, res) => {
    const current = deps.session.read(req.headers.cookie);
    if (current) deps.session.revoke(current);
    res.setHeader('Set-Cookie', deps.session.clearCookie());
    res.status(204).end();
  });

  router.get('/orders', auth, orderReader, async (req, res) => {
    res.json(await listOrders(deps, {
      number: queryString(req.query.number),
      representative: queryString(req.query.representative),
      client: queryString(req.query.client),
      from: queryString(req.query.from),
      to: queryString(req.query.to),
    }, { numberOnly: !canBrowseOrders(req.user!.role) }));
  });

  router.get('/orders/:id/items', auth, orderReader, async (req, res) => {
    res.json(await getOrderItems(deps, String(req.params.id)));
  });

  const reportFilters = (req: Request) => ({
    from: queryString(req.query.from),
    to: queryString(req.query.to),
    representative: queryString(req.query.representative),
    client: queryString(req.query.client),
  });

  // Relatório: consulta pesada (período de até 366 dias), limitada por usuário.
  const reportQuota = (req: Request, res: Response, next: () => void) => {
    const key = req.user!.id;
    const blockedFor = deps.limiters.reports.retryAfterSeconds(key);
    if (blockedFor) {
      deps.logger.warn('report.rate_limited', { requestId: req.requestId, user: req.user!.loginUsuario });
      return tooMany(res, blockedFor);
    }
    deps.limiters.reports.record(key);
    next();
  };

  // Relatório de comissões lançadas: Administrador e Consulta (é a única tela do Consulta); o Autorizador não acessa.
  router.get('/reports/commissions', sameSiteOnly, auth, reportReader, reportQuota, async (req, res) => {
    res.json(await getCommissionReport(deps, reportFilters(req)));
  });

  router.get('/reports/commissions.xlsx', sameSiteOnly, auth, reportReader, reportQuota, async (req, res) => {
    const report = await getCommissionReport(deps, reportFilters(req));
    if (report.limited) {
      // A planilha nunca sai incompleta: acima do limite, o usuário reduz o período ou filtra.
      throw new AppError('VALIDATION', REPORT_TOO_LARGE_MESSAGE);
    }
    const file = buildXlsx(commissionReportSheet(report));
    deps.logger.info('report.exported', {
      requestId: req.requestId,
      user: req.user!.loginUsuario,
      from: report.from,
      to: report.to,
      rows: report.rows.length,
      limited: report.limited,
    });
    res
      .set('Content-Type', XLSX_CONTENT_TYPE)
      .set('Content-Disposition', `attachment; filename="${commissionReportFileName(report)}"`)
      .set('X-Content-Type-Options', 'nosniff')
      .send(file);
  });

  router.post('/authorizations', checkOrigin, auth, authorizer, async (req, res) => {
    const user = req.user!;
    const ip = clientIp(req);
    const blockedFor = Math.max(confirmUserFailures.retryAfterSeconds(user.id), confirmIpFailures.retryAfterSeconds(ip));
    if (blockedFor) {
      deps.logger.warn('authorization.rate_limited', { requestId: req.requestId, user: user.loginUsuario, ip });
      return tooMany(res, blockedFor);
    }
    try {
      const result = await withReservation(
        [confirmUserFailures, confirmIpFailures],
        [user.id, ip],
        isConfirmFailure,
        () => authorizeItems(authorizeDeps, { user, body: req.body }),
        () => confirmUserFailures.reset(user.id),
      );
      deps.logger.info('authorization.saved', {
        requestId: req.requestId,
        user: user.loginUsuario,
        order: result.orderNumber,
        created: result.created,
        replaced: result.replaced,
      });
      return void res.status(201).json({ created: result.created, replaced: result.replaced });
    } catch (error) {
      if (isConfirmFailure(error)) {
        deps.logger.warn('authorization.password_failure', { requestId: req.requestId, user: user.loginUsuario, ip });
      }
      throw error;
    }
  });

  router.use('/admin', createAdminRouter(deps, auth, checkOrigin));

  return router;
}
