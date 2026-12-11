import 'dotenv/config';
import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { createAccessAdminRepository } from './infra/accessAdminRepository.js';
import { createAccessRepository } from './infra/accessRepository.js';
import { createCigamAuthClient } from './infra/cigamAuthClient.js';
import { createCigamUserDirectory } from './infra/cigamUserDirectory.js';
import { createCigamRepository } from './infra/cigamRepository.js';
import { createDatabases } from './infra/db.js';
import { createJsonLogger } from './infra/logger.js';
import { createReptecRepository } from './infra/reptecRepository.js';
import { createSessionManager } from './infra/session.js';

// Falha cedo em produção (lança com a lista do que falta, sem imprimir valores).
const config = loadConfig();
const logger = createJsonLogger();
for (const warning of config.warnings) logger.warn('config.warning', { message: warning });

const databases = createDatabases(config.databases);
const app = createApp({
  session: createSessionManager(config.session),
  cigamAuth: createCigamAuthClient({ loginUrl: config.cigam.loginUrl, timeoutMs: config.cigam.timeoutMs }),
  cigam: createCigamRepository(() => databases.getPool('CIGAM')),
  reptec: createReptecRepository(() => databases.getPool('REPTEC')),
  access: createAccessRepository(() => databases.getPool('REPTEC')),
  accessAdmin: createAccessAdminRepository(() => databases.getPool('REPTEC')),
  cigamUsers: createCigamUserDirectory(() => databases.getPool('CIGAM')),
  logger,
  healthCheck: databases.healthCheck,
  appOrigin: config.appOrigin,
  trustProxy: config.trustProxy,
});

const onListening = () => logger.info('server.listening', { port: config.port, host: config.host ?? 'todas' });
if (config.host) app.listen(config.port, config.host, onListening);
else app.listen(config.port, onListening);
