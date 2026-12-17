import 'dotenv/config';
import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { createAccessAdminRepository } from './infra/accessAdminRepository.js';
import { createAccessRepository } from './infra/accessRepository.js';
import { createCigamAuthClient } from './infra/cigamAuthClient.js';
import { createCigamUserDirectory } from './infra/cigamUserDirectory.js';
import { startFollowupWorker } from './application/erpFollowupWorker.js';
import { createCigamFollowupWriter } from './infra/cigamFollowupWriter.js';
import { createCigamRepository } from './infra/cigamRepository.js';
import { createFollowupQueueRepository } from './infra/followupQueueRepository.js';
import { createDatabases } from './infra/db.js';
import { createJsonLogger } from './infra/logger.js';
import { createReptecRepository } from './infra/reptecRepository.js';
import { createSessionManager } from './infra/session.js';

// Falha cedo em produção (lança com a lista do que falta, sem imprimir valores).
const config = loadConfig();
const logger = createJsonLogger();
for (const warning of config.warnings) logger.warn('config.warning', { message: warning });
// Só ambiente e nomes dos bancos (sem host, usuário ou senha): mostra se a API usa CIGAM ou CIGAM_HOMOLOG.
logger.info('db.config', {
  env: config.isProduction ? 'production' : process.env.NODE_ENV || 'development',
  reptec: config.databases.reptec.database,
  cigam: config.databases.cigam.database,
  cigamWrite: config.databases.cigamWrite.database,
});

const databases = createDatabases(config.databases);
const { erpFollowup } = config;
const followup = erpFollowup.enabled && erpFollowup.publicBaseUrl ? { publicBaseUrl: erpFollowup.publicBaseUrl } : undefined;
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
  followup,
  trustProxy: config.trustProxy,
});

// Envio do acompanhamento ao Cigam (GEACOMP): só com ERP_FOLLOWUP_ENABLED=true.
if (followup) {
  startFollowupWorker({
    queue: createFollowupQueueRepository(() => databases.getPool('REPTEC')),
    writer: createCigamFollowupWriter(() => databases.getPool('CIGAM_WRITE'), {
      campo26: erpFollowup.campo26,
      campo39: erpFollowup.campo39,
    }),
    logger,
  }, erpFollowup.intervalMs);
  logger.info('erp_followup.enabled', { intervalMs: erpFollowup.intervalMs });
}

const onListening = () => logger.info('server.listening', { port: config.port, host: config.host ?? 'todas' });
if (config.host) app.listen(config.port, config.host, onListening);
else app.listen(config.port, onListening);
