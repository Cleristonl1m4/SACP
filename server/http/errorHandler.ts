import type { NextFunction, Request, Response } from 'express';
import { AppError, type AppErrorCode } from '../application/errors.js';
import type { Logger } from '../application/ports.js';
import './types.js';

export const STATUS_BY_CODE: Record<AppErrorCode, number> = {
  VALIDATION: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UPSTREAM: 502,
  UNAVAILABLE: 503,
};

export const DEFAULT_PUBLIC_CODE: Record<AppErrorCode, string> = {
  VALIDATION: 'VALIDATION_ERROR',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'REPLACEMENT_REQUIRED',
  UPSTREAM: 'UPSTREAM_ERROR',
  UNAVAILABLE: 'SERVICE_UNAVAILABLE',
};

export function createErrorHandler(logger: Logger) {
  return (error: unknown, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(error);

    if (error instanceof AppError) {
      const status = STATUS_BY_CODE[error.code];
      if (status >= 500) {
        // Só o tipo/código da causa: a mensagem do driver pode conter host e porta internos.
        const causeError = error.cause as { name?: unknown; code?: unknown } | undefined;
        const cause = causeError ? `${String(causeError.name ?? 'Error')}${causeError.code ? `:${String(causeError.code)}` : ''}` : undefined;
        logger.error('request.failed', { requestId: req.requestId, status, code: error.code, message: error.message, cause });
      }
      return void res.status(status).json({
        ...error.details,
        error: error.message,
        code: error.publicCode ?? DEFAULT_PUBLIC_CODE[error.code],
      });
    }

    // Erros do body parser (JSON inválido, corpo grande demais).
    const status = (error as { status?: unknown } | null)?.status;
    if (status === 413) return void res.status(413).json({ error: 'Corpo da requisição muito grande.', code: 'PAYLOAD_TOO_LARGE' });
    if (status === 400) return void res.status(400).json({ error: 'Corpo da requisição inválido.', code: 'VALIDATION_ERROR' });

    logger.error('request.failed', {
      requestId: req.requestId,
      status: 500,
      message: error instanceof Error ? error.message : 'unknown error',
    });
    res.status(500).json({ error: 'Erro interno do servidor.', code: 'INTERNAL_ERROR' });
  };
}
