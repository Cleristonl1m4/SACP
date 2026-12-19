#!/usr/bin/env node
// Sobe API (Express) e frontend (Vite) em modo desenvolvimento com um único comando.
// Sem dependências: cada processo tem a saída prefixada e, se um terminar, o outro é encerrado.
import { spawn, spawnSync } from 'node:child_process';

const isWindows = process.platform === 'win32';
// --lan: libera o acesso de outros computadores da rede (npm run dev:lan).
const lan = process.argv.includes('--lan');
const lanEnv = lan
  ? {
      SACP_LAN: '1',
      // A API fica só nesta máquina; os outros computadores entram pelo Vite (porta 5173).
      API_HOST: process.env.API_HOST || '127.0.0.1',
      // Confia no X-Forwarded-For apenas do proxy local do Vite, para limitar tentativas por IP real.
      TRUST_PROXY: process.env.TRUST_PROXY || 'loopback',
      // Na rede o acesso é HTTP (http://<ip>:5173): cookie com Secure só é aceito em HTTPS ou em
      // localhost, então quem entra pelo IP "logaria" e cairia em "sessão expirada" no primeiro clique.
      // COOKIE_SECURE tem precedência sobre SESSION_COOKIE_SECURE do .env.
      COOKIE_SECURE: 'false',
      API_PROXY_TARGET: process.env.API_PROXY_TARGET || `http://127.0.0.1:${process.env.API_PORT || 3001}`,
    }
  : {};
// --cigam=homolog | --cigam=producao: escolhe o banco do Cigam (npm run dev:homolog / dev:producao).
// A variável do processo tem precedência sobre o CIGAM_DB_NAME do .env (o dotenv não sobrescreve).
const CIGAM_DATABASES = { homolog: 'CIGAM_HOMOLOG', producao: 'CIGAM' };
const cigamArg = process.argv.find((arg) => arg.startsWith('--cigam='))?.slice('--cigam='.length);
if (cigamArg !== undefined && !(cigamArg in CIGAM_DATABASES)) {
  process.stderr.write(`--cigam inválido: "${cigamArg}". Use --cigam=homolog ou --cigam=producao.\n`);
  process.exit(1);
}
const cigamEnv = cigamArg ? { CIGAM_DB_NAME: CIGAM_DATABASES[cigamArg] } : {};
const npm = isWindows ? 'npm.cmd' : 'npm';

const processes = [
  { name: 'api', script: 'dev:api', color: '\x1b[36m' },
  { name: 'web', script: 'dev:web', color: '\x1b[35m' },
];

const children = [];
let shuttingDown = false;

function prefixLines(name, color, stream, target) {
  let buffer = '';
  stream.setEncoding('utf8');
  stream.on('data', (chunk) => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) target.write(`${color}[${name}]\x1b[0m ${line}\n`);
  });
  stream.on('end', () => {
    if (buffer) target.write(`${color}[${name}]\x1b[0m ${buffer}\n`);
  });
}

function killTree(child) {
  if (!child.pid || child.exitCode !== null) return;
  if (isWindows) {
    // No Windows o npm roda via shell: é preciso encerrar a árvore inteira.
    spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    try { process.kill(-child.pid, 'SIGTERM'); } catch { child.kill('SIGTERM'); }
  }
}

function shutdown(code) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) killTree(child);
  process.exit(code);
}

for (const { name, script, color } of processes) {
  const child = spawn(npm, ['run', script], {
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: isWindows,
    detached: !isWindows,
    // Mantém cores mesmo com saída em pipe, salvo se o terminal pediu NO_COLOR.
    env: {
      ...process.env,
      ...lanEnv,
      ...cigamEnv,
      ...(process.env.NO_COLOR || !process.stdout.isTTY ? {} : { FORCE_COLOR: '1' }),
    },
  });
  prefixLines(name, color, child.stdout, process.stdout);
  prefixLines(name, color, child.stderr, process.stderr);
  child.on('exit', (code) => {
    if (shuttingDown) return;
    process.stderr.write(`${color}[${name}]\x1b[0m encerrou (código ${code ?? 'sinal'}); parando os demais processos.\n`);
    shutdown(code ?? 1);
  });
  children.push(child);
}

if (cigamArg === 'producao') {
  process.stdout.write('\n\x1b[41m\x1b[97m ATENÇÃO \x1b[0m Banco do Cigam: CIGAM (PRODUÇÃO). Autorizações e acompanhamentos usam dados reais.\n\n');
} else if (cigamArg === 'homolog') {
  process.stdout.write('\nBanco do Cigam: CIGAM_HOMOLOG (homologação).\n\n');
}

if (lan) {
  process.stdout.write(
    '\nModo rede local: abra nos outros computadores o endereço "Network" que o Vite mostrar abaixo.\n' +
      'O tráfego é HTTP sem criptografia: use só em rede interna confiável.\n\n',
  );
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
