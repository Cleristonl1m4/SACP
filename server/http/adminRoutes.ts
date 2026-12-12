import { Router, type ErrorRequestHandler, type Request, type RequestHandler, type Response } from 'express';
import {
  createAdminUser,
  listAdminProfiles,
  listAdminUsers,
  searchAdminPeople,
  searchCigamUsers,
  updateAdminUser,
} from '../application/adminUsers.js';
import type { RoleChecker } from '../application/access.js';
import { AppError } from '../application/errors.js';
import type { AccessAdminRepository, AccessRepository, CigamUserDirectory, Logger } from '../application/ports.js';
import { accessLoginKey } from '../domain/roles.js';
import { DEFAULT_PUBLIC_CODE } from './errorHandler.js';
import { adminOnly } from './middlewares.js';
import type { RateLimiter } from './rateLimit.js';
import './types.js';

export interface AdminRouterDeps {
  accessAdmin: AccessAdminRepository;
  access: AccessRepository;
  cigamUsers: CigamUserDirectory;
  checkRole: RoleChecker;
  logger: Logger;
  limiters: { adminPeople: RateLimiter; adminCigamUsers: RateLimiter };
}

const actorOf = (req: Request) => accessLoginKey(req.user!.loginUsuario);
const routeOf = (req: Request) => `${req.method} ${req.baseUrl}${req.route ? String(req.route.path) : req.path}`;

/** Login alvo da requisição (parâmetro da rota ou campo `login` do corpo), sem outros dados do corpo. */
function targetOf(req: Request): string | undefined {
  const raw = req.params.login ?? (req.body as { login?: unknown } | undefined)?.login;
  return typeof raw === 'string' && raw.length <= 100 ? accessLoginKey(raw) : undefined;
}

/**
 * Gestão de usuários (/api/admin): sessão + papel administrador; escritas também exigem Origin.
 * A autorização definitiva é a da procedure no banco (relê o cadastro, sem cache);
 * o `actor` vem SEMPRE da sessão, nunca do corpo. Negações (4xx de AppError e papel insuficiente)
 * são auditadas em `admin.denied`, sem corpo, nome ou observação.
 */
export function createAdminRouter(deps: AdminRouterDeps, auth: RequestHandler, checkOrigin: RequestHandler): Router {
  const router = Router();

  const guard: RequestHandler = (req, res, next) => {
    // Os params da rota não existem mais no handler de erro do router: guarda o alvo aqui.
    res.locals.auditTarget = targetOf(req);
    if (req.user?.role !== 'administrador') {
      deps.logger.warn('admin.denied', {
        requestId: req.requestId,
        actor: actorOf(req),
        route: routeOf(req),
        target: targetOf(req),
        publicCode: 'FORBIDDEN',
      });
    }
    adminOnly(req, res, next);
  };

  router.get('/users', auth, guard, async (req, res) => {
    res.json({ users: await listAdminUsers(deps, actorOf(req)) });
  });

  router.get('/profiles', auth, guard, async (req, res) => {
    res.json({ profiles: await listAdminProfiles(deps, actorOf(req)) });
  });

  /** Reserva uma busca do ator no limitador; false = já respondeu 429. */
  const reserve = (limiter: RateLimiter, req: Request, res: Response): boolean => {
    const actor = actorOf(req);
    const blockedFor = limiter.retryAfterSeconds(actor);
    if (blockedFor) {
      deps.logger.warn('admin.denied', { requestId: req.requestId, actor, route: routeOf(req), publicCode: 'RATE_LIMITED' });
      res.set('Retry-After', String(blockedFor)).status(429)
        .json({ error: 'Muitas tentativas. Tente novamente em alguns minutos.', code: 'RATE_LIMITED' });
      return false;
    }
    limiter.record(actor);
    return true;
  };

  router.get('/people', auth, guard, async (req, res) => {
    if (!reserve(deps.limiters.adminPeople, req, res)) return;
    res.json({ people: await searchAdminPeople(deps, actorOf(req), req.query.name) });
  });

  router.get('/cigam-users', auth, guard, async (req, res) => {
    if (!reserve(deps.limiters.adminCigamUsers, req, res)) return;
    res.json({ users: await searchCigamUsers(deps, actorOf(req), req.query.q) });
  });

  router.post('/users', checkOrigin, auth, guard, async (req, res) => {
    const actor = actorOf(req);
    const user = await createAdminUser(deps, actor, req.body);
    deps.checkRole.forget(user.login);
    deps.logger.info('admin.user_created', { requestId: req.requestId, actor, target: user.login });
    res.status(201).json({ user });
  });

  router.patch('/users/:login', checkOrigin, auth, guard, async (req, res) => {
    const actor = actorOf(req);
    const user = await updateAdminUser(deps, actor, req.params.login, req.body);
    deps.checkRole.forget(user.login);
    deps.logger.info('admin.user_updated', { requestId: req.requestId, actor, target: user.login });
    res.json({ user });
  });

  const audit: ErrorRequestHandler = (error, req, res, next) => {
    if (error instanceof AppError && error.code !== 'UPSTREAM' && error.code !== 'UNAVAILABLE' && req.user) {
      deps.logger.warn('admin.denied', {
        requestId: req.requestId,
        actor: actorOf(req),
        route: routeOf(req),
        target: res.locals.auditTarget as string | undefined,
        publicCode: error.publicCode ?? DEFAULT_PUBLIC_CODE[error.code],
      });
    }
    next(error);
  };
  router.use(audit);

  return router;
}
