import express, { type Express } from 'express';
import { createRoleChecker } from './application/access.js';
import type { TrustProxy } from './config/env.js';
import type { AccessAdminRepository, AuthDeps, CigamUserDirectory, CigamRepository, Logger, ReptecRepository, SessionManager } from './application/ports.js';
import { createErrorHandler } from './http/errorHandler.js';
import { requestContext, securityHeaders } from './http/middlewares.js';
import { RateLimiter } from './http/rateLimit.js';
import { createApiRouter } from './http/routes.js';

export interface AppDeps extends AuthDeps {
  session: SessionManager;
  cigam: CigamRepository;
  reptec: ReptecRepository;
  accessAdmin: AccessAdminRepository;
  cigamUsers: CigamUserDirectory;
  logger: Logger;
  healthCheck: () => Promise<{ reptec: 'ok' | 'unavailable'; cigam: 'ok' | 'unavailable' }>;
  appOrigin?: string;
  /** Acompanhamento no Cigam ligado (ERP_FOLLOWUP_ENABLED). */
  followup?: { publicBaseUrl: string };
  trustProxy?: TrustProxy;
  /** Relógio injetável (rate limit). */
  now?: () => number;
  /** Validade do cache do cadastro de acesso por login (padrão 60 s). */
  accessCacheMs?: number;
  /** Intervalo da limpeza periódica dos limitadores; 0 desliga (testes). */
  rateLimitCleanupMs?: number;
}

const WINDOW_MS = 15 * 60 * 1000;

export function createApp(deps: AppDeps): Express {
  const app = express();
  app.disable('x-powered-by');
  if (deps.trustProxy !== undefined && deps.trustProxy !== false) app.set('trust proxy', deps.trustProxy);

  const limiter = (max: number) => new RateLimiter({ max, windowMs: WINDOW_MS, now: deps.now });
  const limiters = {
    loginIpFailures: limiter(30),
    loginFailures: limiter(5),
    loginDeniedIp: limiter(30),
    confirmUserFailures: limiter(5),
    confirmIpFailures: limiter(30),
    adminPeople: limiter(60),
    adminCigamUsers: limiter(60),
    reports: limiter(60),
    publicLinks: limiter(300),
    publicLinkFailures: limiter(30),
  };
  const cleanupMs = deps.rateLimitCleanupMs ?? 60_000;
  if (cleanupMs > 0) Object.values(limiters).forEach((item) => item.startCleanup(cleanupMs));

  app.use(requestContext);
  app.use(securityHeaders);
  app.use(express.json({ limit: '64kb' }));
  const checkRole = createRoleChecker(deps.access, { ttlMs: deps.accessCacheMs, now: deps.now });
  app.use('/api', createApiRouter({ ...deps, limiters, checkRole }));
  app.use(createErrorHandler(deps.logger));
  return app;
}
