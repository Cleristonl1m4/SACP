import type { Session } from '../application/ports.js';
import type { User } from '../domain/types.js';

declare module 'express-serve-static-core' {
  interface Request {
    user?: User;
    session?: Session;
    requestId?: string;
  }
}
