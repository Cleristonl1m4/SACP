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
  databases: { reptec: DbSettings; cigam: DbSettings; cigamWrite: DbSettings };
  /** Acompanhamento no Cigam (GEACOMP) e link público da linha; desligado por padrão. */
  erpFollowup: ErpFollowupConfig;
  /** Avisos não fatais. */
  warnings: string[];
}

export interface ErpFollowupConfig {
  enabled: boolean;
  /** Endereço público (externo) onde a página /comissao/ é publicada, sem barra final. */
  publicBaseUrl?: string;
  /** Intervalo entre lotes de envio. */
  intervalMs: number;
  /** Campo26 (char 1) e Campo39 (bit) da GEACOMP: a confirmar com o suporte do ERP. */
  campo26: string;
  campo39: boolean;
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

/** Banco do Cigam sem CIGAM_DB_NAME: produção usa CIGAM; homologação, testes e desenvolvimento usam CIGAM_HOMOLOG. */
export const CIGAM_DB_PRODUCTION = 'CIGAM';
export const CIGAM_DB_HOMOLOG = 'CIGAM_HOMOLOG';

function dbSettings(env: Env, prefix: 'REPTEC' | 'CIGAM', isProduction: boolean): DbSettings {
  const get = (name: string, fallback?: string) => env[`${prefix}_DB_${name}`] || fallback;
  const reptec = prefix === 'REPTEC';
  const cigamDefault = isProduction ? CIGAM_DB_PRODUCTION : CIGAM_DB_HOMOLOG;
  return {
    host: get('HOST', reptec ? env.DB_SERVER || env.DB_HOST || 'localhost' : env.DB_SERVER || env.DB_HOST),
    database: get('NAME', reptec ? env.DB_DATABASE || env.DB_NAME || 'REPTEC' : cigamDefault) as string,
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

/**
 * Conexão usada para gravar o acompanhamento na GEACOMP. Por padrão é a mesma do Cigam
 * (CIGAM_DB_*); CIGAM_WRITE_DB_* é opcional (ex.: CIGAM_WRITE_DB_NAME para testar em homologação).
 */
function cigamWriteSettings(env: Env, read: DbSettings): DbSettings {
  const get = (name: string) => env[`CIGAM_WRITE_DB_${name}`]?.trim() || undefined;
  return {
    ...read,
    host: get('HOST') ?? read.host,
    database: get('NAME') ?? read.database,
    user: get('USER') ?? read.user,
    password: get('PASSWORD') ?? read.password,
    port: get('PORT') ? Number(get('PORT')) : read.port,
    poolMax: 2,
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

  const cigamRead = dbSettings(env, 'CIGAM', isProduction);
  const databases = { reptec: dbSettings(env, 'REPTEC', isProduction), cigam: cigamRead, cigamWrite: cigamWriteSettings(env, cigamRead) };
  // Cigam do outro ambiente (produção em homologação, ou o inverso) só por escolha explícita, e com aviso.
  const [wrongCigam, wrongLabel, expectedCigam] = isProduction
    ? [CIGAM_DB_HOMOLOG, 'homologação', CIGAM_DB_PRODUCTION]
    : [CIGAM_DB_PRODUCTION, 'produção', CIGAM_DB_HOMOLOG];
  for (const [name, db] of [['CIGAM', databases.cigam], ['CIGAM_WRITE', databases.cigamWrite]] as const) {
    if (db.database.trim().toUpperCase() === wrongCigam) {
      warnings.push(`Banco ${name} aponta para ${wrongCigam} (${wrongLabel}) com NODE_ENV=${nodeEnv}; o padrão é ${expectedCigam}.`);
    }
  }

  const followupEnabled = envBoolean(env.ERP_FOLLOWUP_ENABLED, false, 'ERP_FOLLOWUP_ENABLED');
  const { origin: publicBaseUrl, invalid: publicBaseInvalid } = normalizeOrigin(env.PUBLIC_LINK_BASE_URL);
  // Vazio (o dotenv apara espaços) = padrão ' '.
  const campo26 = env.ERP_FOLLOWUP_CAMPO26 || ' ';
  const followupInterval = Number(env.ERP_FOLLOWUP_INTERVAL_MS || 60_000);
  // Com o acompanhamento ligado, configuração incompleta é fatal em qualquer ambiente.
  const followupProblems: string[] = [];
  if (followupEnabled) {
    if (!publicBaseUrl || publicBaseInvalid) followupProblems.push('PUBLIC_LINK_BASE_URL (URL válida) com ERP_FOLLOWUP_ENABLED=true');
    else if (isProduction && !publicBaseUrl.startsWith('https:')) followupProblems.push('PUBLIC_LINK_BASE_URL deve usar https em produção');
    if (campo26.length !== 1) followupProblems.push('ERP_FOLLOWUP_CAMPO26 deve ter exatamente 1 caractere');
    const writeUser = env.CIGAM_WRITE_DB_USER?.trim();
    // Usuário próprio sem senha própria herdaria a senha da leitura: sempre um erro de configuração.
    if (writeUser && !env.CIGAM_WRITE_DB_PASSWORD) followupProblems.push('CIGAM_WRITE_DB_PASSWORD (obrigatória com CIGAM_WRITE_DB_USER)');
    // Sem CIGAM_WRITE_DB_USER (decisão de 2026-12-14), a gravação usa a mesma conexão do Cigam
    // já configurada: esse usuário precisa de INSERT em dbo.GEACOMP.
    // Produção: o limite por IP da página pública precisa do IP real do cliente (atrás do proxy).
    if (isProduction && trustProxy === false) followupProblems.push('TRUST_PROXY (a página pública fica atrás do proxy reverso)');
  }
  if (isProduction) {
    for (const [name, db] of Object.entries(databases)) {
      if (!db.encrypt) warnings.push(`Banco ${name.toUpperCase()} com encrypt=false em produção.`);
      if (db.trustServerCertificate) warnings.push(`Banco ${name.toUpperCase()} com trustServerCertificate=true em produção.`);
    }
  }

  if (problems.length) {
    throw new Error(`Configuração inválida para produção. Ajuste: ${problems.join('; ')}.`);
  }
  if (followupProblems.length) {
    throw new Error(`Configuração inválida do acompanhamento no Cigam. Ajuste: ${followupProblems.join('; ')}.`);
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
    erpFollowup: {
      enabled: followupEnabled,
      publicBaseUrl,
      intervalMs: Number.isFinite(followupInterval) && followupInterval >= 5_000 ? followupInterval : 60_000,
      campo26,
      campo39: envBoolean(env.ERP_FOLLOWUP_CAMPO39, false, 'ERP_FOLLOWUP_CAMPO39'),
    },
    warnings,
  };
}
