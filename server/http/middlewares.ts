import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ACCESS_DENIED_MESSAGE, type RoleChecker } from '../application/access.js';
import { AppError } from '../application/errors.js';
import type { SessionManager } from '../application/ports.js';
import { canAuthorize, canViewReport } from '../domain/roles.js';
import './types.js';

/** Tolerância de relógio entre a aplicação e o banco ao comparar a emissão da sessão com a mudança de acesso. */
const CLOCK_SKEW_MS = 30_000;
const ACCESS_CHANGED_MESSAGE = 'Seu acesso ao SACP foi alterado. Entre novamente.';

export function requestContext(req: Request, res: Response, next: NextFunction) {
  req.requestId = randomUUID();
  res.setHeader('X-Request-Id', req.requestId);
  next();
}

/** A API só serve JSON: CSP restritiva, sem sniffing, sem frames, sem cache. */
export function securityHeaders(req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  if (req.path.startsWith('/api')) res.setHeader('Cache-Control', 'no-store');
  next();
}

/**
 * Sessão válida E acesso ainda liberado no cadastro central (com cache curto).
 * Acesso revogado: encerra a sessão e responde 401 SESSION_REQUIRED (a interface volta ao login).
 * Perfil alterado: a requisição já usa o papel atual. Erro ao ler o cadastro: a requisição falha.
 */
export function createAuth(session: SessionManager, checkRole: RoleChecker): RequestHandler {
  return async (req, res, next) => {
    const current = session.read(req.headers.cookie);
    if (!current) return void res.status(401).json({ error: 'Autenticação necessária.', code: 'SESSION_REQUIRED' });
    try {
      const { role, changedAt } = await checkRole.detail(current.user.loginUsuario);
      // Acesso alterado depois da emissão da sessão (tolerância de relógio app x banco): sessão antiga não é reaproveitada.
      if (changedAt !== null && current.iat < changedAt - CLOCK_SKEW_MS) {
        session.revoke(current);
        res.setHeader('Set-Cookie', session.clearCookie());
        return void res.status(401).json({ error: ACCESS_CHANGED_MESSAGE, code: 'SESSION_REQUIRED', reason: 'ACCESS_CHANGED' });
      }
      req.session = current;
      req.user = role === current.user.role ? current.user : { ...current.user, role };
      next();
    } catch (error) {
      if (error instanceof AppError && error.publicCode === 'ACCESS_DENIED') {
        session.revoke(current);
        res.setHeader('Set-Cookie', session.clearCookie());
        return void res.status(401).json({ error: ACCESS_DENIED_MESSAGE, code: 'SESSION_REQUIRED', reason: 'ACCESS_REVOKED' });
      }
      next(error);
    }
  };
}

export function authorizer(req: Request, res: Response, next: NextFunction) {
  if (!canAuthorize(req.user?.role)) {
    return void res.status(403).json({ error: 'Apenas autorizadores e administradores podem registrar autorizações.', code: 'FORBIDDEN' });
  }
  next();
}

/** Pesquisa de pedidos e itens: o perfil Consulta só tem acesso ao relatório de comissões. */
export function orderReader(req: Request, res: Response, next: NextFunction) {
  if (!canAuthorize(req.user?.role)) {
    return void res.status(403).json({ error: 'O perfil Consulta tem acesso apenas ao relatório de comissões.', code: 'FORBIDDEN' });
  }
  next();
}

export const REPORT_FORBIDDEN_MESSAGE = 'O perfil Autorizador não tem acesso ao relatório de comissões.';

/** Relatório de comissões (tela e XLSX): Administrador e Consulta; o Autorizador recebe 403. */
export function reportReader(req: Request, res: Response, next: NextFunction) {
  if (!canViewReport(req.user?.role)) {
    return void res.status(403).json({ error: REPORT_FORBIDDEN_MESSAGE, code: 'FORBIDDEN' });
  }
  next();
}

/**
 * Recusa requisições disparadas por outro site (Sec-Fetch-Site: cross-site), como um link externo
 * que abriria o download do relatório na sessão do usuário. Navegadores antigos não enviam o cabeçalho.
 */
export function sameSiteOnly(req: Request, res: Response, next: NextFunction) {
  if (req.get('sec-fetch-site') === 'cross-site') {
    return void res.status(403).json({ error: 'Origem da requisição não permitida.', code: 'ORIGIN_NOT_ALLOWED' });
  }
  next();
}

export function adminOnly(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== 'administrador') {
    return void res.status(403).json({ error: 'Apenas administradores do SACP podem gerenciar usuários.', code: 'FORBIDDEN' });
  }
  next();
}

export function createCheckOrigin(appOrigin: string | undefined): RequestHandler {
  return (req, res, next) => {
    const origin = req.get('origin');
    const expectedOrigin = appOrigin || `${req.protocol}://${req.get('host')}`;
    if (!origin || origin !== expectedOrigin) {
      return void res.status(403).json({ error: 'Origem da requisição não permitida.', code: 'ORIGIN_NOT_ALLOWED' });
    }
    next();
  };
}
