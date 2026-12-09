import { randomBytes } from 'node:crypto';
import { isIP } from 'node:net';

export interface DbSettings {
  host?: string;
  port: number;
  database: string;
  user?: string;
  password?: string;
  encrypt: boolean;
  trustServerCertificate: boolean;
  poolMax: number;
}

export type TrustProxy = boolean | number | string;

export interface AppConfig {
  nodeEnv: string;
  isProduction: boolean;
  port: number;
  /** Interface onde a API escuta (API_HOST); sem valor, todas. */
  host?: string;
  appOrigin?: string;
  trustProxy: TrustProxy;
  session: { secret: string; ttlSeconds: number; cookieSecure: boolean };
  cigam: { loginUrl?: string; timeoutMs: number };
  databases: { reptec: DbSettings; cigam: DbSettings };
  /** Avisos não fatais. */
  warnings: string[];
}

type Env = Record<string, string | undefined>;

const TRUE_VALUES = ['true', '1', 'yes', 'on'];
const FALSE_VALUES = ['false', '0', 'no', 'off'];

/** Lança erro (sem imprimir o valor) para qualquer valor fora de true/false/1/0/yes/no/on/off. */
export function envBoolean(value: string | undefined, fallback: boolean, name = 'variável'): boolean {
  if (value === undefined || value.trim() === '') return fallback;
  const normalized = value.trim().toLowerCase();
  if (TRUE_VALUES.includes(normalized)) return true;
  if (FALSE_VALUES.includes(normalized)) return false;
  throw new Error(`Valor booleano inválido em ${name}. Use true/false, 1/0, yes/no ou on/off.`);
}

/** '' -> desligado; '1' -> 1 salto; 'true'/'false'; demais (ex.: 'loopback', sub-redes) repassados ao Express. */
export function parseTrustProxy(value: string | undefined): TrustProxy {
  const text = (value ?? '').trim();
  if (!text) return false;
  if (/^\d+$/.test(text)) return Number(text);
  const lower = text.toLowerCase();
  if (lower === 'true') return true;
  if (lower === 'false') return false;
  return text;
}

/** Em produção: número de saltos, `loopback`/`linklocal`/`uniquelocal` ou lista de IPs/sub-redes (CIDR). */
function isSafeTrustProxy(value: TrustProxy): boolean {
  if (value === false) return true;
  if (value === true) return false;
  if (typeof value === 'number') return value >= 1;
  return value.split(',').every((raw) => {
    const token = raw.trim();
    if (['loopback', 'linklocal', 'uniquelocal'].includes(token.toLowerCase())) return true;
    const [address, prefix, ...rest] = token.split('/');
    if (rest.length) return false;
    const version = isIP(address);
    if (!version) return false;
    if (prefix === undefined) return true;
    return /^\d+$/.test(prefix) && Number(prefix) <= (version === 4 ? 32 : 128);
  });
}

function dbSettings(env: Env, prefix: 'REPTEC' | 'CIGAM'): DbSettings {
  const get = (name: string, fallback?: string) => env[`${prefix}_DB_${name}`] || fallback;
  const reptec = prefix === 'REPTEC';
  return {
    host: get('HOST', reptec ? env.DB_SERVER || env.DB_HOST || 'localhost' : env.DB_SERVER || env.DB_HOST),
    database: get('NAME', reptec ? env.DB_DATABASE || env.DB_NAME || 'REPTEC' : 'CIGAM') as string,
    user: get('USER', env.DB_USER),
    password: get('PASSWORD', env.DB_PASSWORD),
    port: Number(get('PORT', env.DB_PORT || '1433')),
    encrypt: envBoolean(get('ENCRYPT', env.DB_ENCRYPT), true, `${prefix}_DB_ENCRYPT`),
    trustServerCertificate: envBoolean(
      get('TRUST_SERVER_CERTIFICATE', env.DB_TRUST_SERVER_CERTIFICATE),
      false,
      `${prefix}_DB_TRUST_SERVER_CERTIFICATE`,
    ),
    poolMax: Number(env.DB_POOL_MAX || 10),
  };
}

function parseLoginUrl(raw: string | undefined): { url?: string; https: boolean } {
  const text = raw?.trim();
  if (!text) return { https: false };
  try {
    const parsed = new URL(text);
    return { url: text, https: parsed.protocol === 'https:' };
  } catch {
    return { https: false };
  }
}

/** Segredo fraco: curto, com cara de placeholder ou com pouca variedade de caracteres. */
function isWeakSecret(secret: string): boolean {
  return secret.length < 32
    || /replace|change|example/i.test(secret)
    || new Set(secret).size < 16;
}

/** Normaliza para a origem (esquema + host + porta), sem barra final. */
function normalizeOrigin(raw: string | undefined): { origin?: string; invalid: boolean } {
  const text = raw?.trim();
  if (!text) return { invalid: false };
  try {
    const url = new URL(text);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return { invalid: true };
    return { origin: url.origin, invalid: false };
  } catch {
    return { invalid: true };
  }
}

/**
 * Lê e valida as variáveis de ambiente. Em produção, lança Error listando o que falta
 * (nomes das variáveis, nunca valores).
 */
export function loadConfig(env: Env = process.env): AppConfig {
  const nodeEnv = env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';
  const problems: string[] = [];
  const warnings: string[] = [];

  let secret = env.SESSION_SECRET || env.SECRET_KEY || '';
  if (isWeakSecret(secret)) {
    if (isProduction) {
      problems.push('SESSION_SECRET (ou SECRET_KEY) forte: ≥32 caracteres, aleatório, sem texto de placeholder');
    } else if (secret.length < 32) {
      warnings.push('SESSION_SECRET ausente ou curto: usando segredo aleatório (sessões caem ao reiniciar).');
      secret = randomBytes(32).toString('base64url');
    }
  }

  const rawOrigin = env.APP_ORIGIN || (isProduction ? env.PUBLIC_BASE_URL : undefined);
  const { origin: appOrigin, invalid: originInvalid } = normalizeOrigin(rawOrigin);
  if (isProduction && (!rawOrigin || originInvalid)) problems.push('APP_ORIGIN (ou PUBLIC_BASE_URL) com URL válida');
  else if (originInvalid) warnings.push('APP_ORIGIN inválida: ignorada.');
  else if (isProduction && appOrigin && !appOrigin.startsWith('https:')) {
    problems.push('APP_ORIGIN (ou PUBLIC_BASE_URL) deve usar https em produção');
  }

  const login = parseLoginUrl(env.CIGAM_LOGIN_URL);
  if (isProduction && !login.url) problems.push('CIGAM_LOGIN_URL (URL válida)');
  else if (isProduction && !login.https) problems.push('CIGAM_LOGIN_URL deve usar https');
  else if (!login.url) {
    warnings.push('CIGAM_LOGIN_URL não configurada: o login responderá 503.');
  }

  const trustProxy = parseTrustProxy(env.TRUST_PROXY);
  if (isProduction && !isSafeTrustProxy(trustProxy)) {
    problems.push('TRUST_PROXY: use número de saltos (ex.: 1), loopback ou lista de sub-redes; "true" não é aceito');
  }

  const databases = { reptec: dbSettings(env, 'REPTEC'), cigam: dbSettings(env, 'CIGAM') };
  if (isProduction) {
    for (const [name, db] of Object.entries(databases)) {
      if (!db.encrypt) warnings.push(`Banco ${name.toUpperCase()} com encrypt=false em produção.`);
      if (db.trustServerCertificate) warnings.push(`Banco ${name.toUpperCase()} com trustServerCertificate=true em produção.`);
    }
  }

  if (problems.length) {
    throw new Error(`Configuração inválida para produção. Ajuste: ${problems.join('; ')}.`);
  }

  const ttl = Number(env.SESSION_TTL_SECONDS || 28800);
  const timeout = Number(env.CIGAM_TIMEOUT_MS || 10000);
  // Origem https => cookie Secure sempre.
  const cookieSecure = envBoolean(env.COOKIE_SECURE ?? env.SESSION_COOKIE_SECURE, false, 'COOKIE_SECURE')
    || Boolean(appOrigin?.startsWith('https:'));
  return {
    nodeEnv,
    isProduction,
    port: Number(env.API_PORT || 3001),
    host: env.API_HOST?.trim() || undefined,
    appOrigin,
    trustProxy,
    session: {
      secret,
      ttlSeconds: Number.isFinite(ttl) && ttl > 0 ? ttl : 28800,
      cookieSecure,
    },
    cigam: {
      loginUrl: login.url,
      timeoutMs: Number.isFinite(timeout) && timeout > 0 ? timeout : 10000,
    },
    databases,
    warnings,
  };
}
