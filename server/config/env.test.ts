import { describe, expect, it } from 'vitest';
import { loadConfig, parseTrustProxy } from './env.js';

const good = {
  NODE_ENV: 'production',
  SESSION_SECRET: 'aB3$kLm9QzXv2WpR7tYh5NcJ8dFg1SeU',
  APP_ORIGIN: 'https://app.example',
  CIGAM_LOGIN_URL: 'https://cigam.example/login',
};

describe('loadConfig', () => {
  it('produção válida', () => {
    expect(loadConfig(good).cigam.loginUrl).toBe(good.CIGAM_LOGIN_URL);
  });
  it('produção: lista o que falta sem imprimir valores', () => {
    expect(() => loadConfig({ NODE_ENV: 'production', SESSION_SECRET: 'curto' })).toThrow(/SESSION_SECRET.*APP_ORIGIN.*CIGAM_LOGIN_URL/);
    try { loadConfig({ NODE_ENV: 'production', SESSION_SECRET: 'curto' }); } catch (e) {
      expect((e as Error).message).not.toContain('curto');
    }
  });
  it('produção exige https', () => {
    expect(() => loadConfig({ ...good, CIGAM_LOGIN_URL: 'http://x/login' })).toThrow(/https/);
  });
  it('API_HOST define a interface da API; sem valor, escuta em todas', () => {
    expect(loadConfig({ API_HOST: ' 127.0.0.1 ' }).host).toBe('127.0.0.1');
    expect(loadConfig({}).host).toBeUndefined();
  });
  it('Cigam sem CIGAM_DB_NAME: CIGAM em produção e CIGAM_HOMOLOG fora dela', () => {
    expect(loadConfig(good).databases.cigam.database).toBe('CIGAM');
    expect(loadConfig({}).databases.cigam.database).toBe('CIGAM_HOMOLOG');
    expect(loadConfig({ NODE_ENV: 'test' }).databases.cigamWrite.database).toBe('CIGAM_HOMOLOG');
    expect(loadConfig({}).databases.reptec.database).toBe('REPTEC');
  });
  it('avisa quando o Cigam aponta para o banco do outro ambiente', () => {
    const warns = (env: Record<string, string>) => loadConfig(env).warnings.filter((w) => w.startsWith('Banco CIGAM'));
    expect(warns({ CIGAM_DB_NAME: 'CIGAM' })).toHaveLength(2);
    expect(warns({ CIGAM_WRITE_DB_NAME: 'cigam' })).toHaveLength(1);
    expect(warns({})).toHaveLength(0);
    expect(warns({ ...good, CIGAM_DB_NAME: 'CIGAM' })).toHaveLength(0);
    expect(warns({ ...good })).toHaveLength(0);
    expect(warns({ ...good, CIGAM_DB_NAME: 'CIGAM_HOMOLOG' })).toHaveLength(2);
  });
  it('desenvolvimento: avisa e segue sem CIGAM_LOGIN_URL', () => {
    const config = loadConfig({});
    expect(config.cigam.loginUrl).toBeUndefined();
    expect(config.warnings.length).toBeGreaterThan(0);
  });
  it('produção rejeita TRUST_PROXY=true e aceita saltos, loopback e sub-redes', () => {
    expect(() => loadConfig({ ...good, TRUST_PROXY: 'true' })).toThrow(/TRUST_PROXY/);
    expect(() => loadConfig({ ...good, TRUST_PROXY: 'lixo' })).toThrow(/TRUST_PROXY/);
    expect(loadConfig({ ...good, TRUST_PROXY: '1' }).trustProxy).toBe(1);
    expect(loadConfig({ ...good, TRUST_PROXY: 'loopback' }).trustProxy).toBe('loopback');
    expect(loadConfig({ ...good, TRUST_PROXY: '10.0.0.0/8, 192.168.1.5' }).trustProxy).toBe('10.0.0.0/8, 192.168.1.5');
  });
  it('produção rejeita segredo placeholder, com palavras suspeitas ou baixa entropia', () => {
    for (const secret of [
      'replace-with-at-least-32-random-characters',
      'please-change-me-please-change-me-now-1234',
      'my-example-secret-value-1234567890-abc',
      'ab'.repeat(20),
    ]) {
      expect(() => loadConfig({ ...good, SESSION_SECRET: secret })).toThrow(/SESSION_SECRET/);
    }
  });
  it('APP_ORIGIN: normaliza barra final, força cookie Secure em https e recusa http em produção', () => {
    const config = loadConfig({ ...good, APP_ORIGIN: 'https://app.example/' });
    expect(config.appOrigin).toBe('https://app.example');
    expect(config.session.cookieSecure).toBe(true);
    expect(() => loadConfig({ ...good, APP_ORIGIN: 'http://app.example' })).toThrow(/https/);
  });
  it('boolean inválido lança erro sem imprimir o valor', () => {
    expect(() => loadConfig({ COOKIE_SECURE: 'talvez' })).toThrow(/COOKIE_SECURE/);
    expect(() => loadConfig({ DB_ENCRYPT: 'talvez' })).toThrow(/ENCRYPT/);
    try { loadConfig({ COOKIE_SECURE: 'talvez' }); } catch (e) { expect((e as Error).message).not.toContain('talvez'); }
  });
  it('produção avisa encrypt=false e trustServerCertificate=true', () => {
    const config = loadConfig({ ...good, DB_ENCRYPT: 'false', DB_TRUST_SERVER_CERTIFICATE: 'true' });
    expect(config.warnings.some((w) => w.includes('encrypt=false'))).toBe(true);
    expect(config.warnings.some((w) => w.includes('trustServerCertificate=true'))).toBe(true);
  });
  it('TRUST_PROXY', () => {
    expect(parseTrustProxy('')).toBe(false);
    expect(parseTrustProxy('1')).toBe(1);
    expect(parseTrustProxy('loopback')).toBe('loopback');
  });
});

describe('acompanhamento no Cigam (ERP_FOLLOWUP_*)', () => {
  it('desligado por padrão', () => {
    const { erpFollowup } = loadConfig({});
    expect(erpFollowup.enabled).toBe(false);
    expect(erpFollowup.campo26).toBe(' ');
    expect(erpFollowup.campo39).toBe(false);
  });

  it('ligado exige PUBLIC_LINK_BASE_URL válida em qualquer ambiente', () => {
    expect(() => loadConfig({ ERP_FOLLOWUP_ENABLED: 'true' })).toThrow(/PUBLIC_LINK_BASE_URL/);
    expect(() => loadConfig({ ...good, ERP_FOLLOWUP_ENABLED: 'true', PUBLIC_LINK_BASE_URL: 'http://sacp.example' })).toThrow(/https/);
    expect(() => loadConfig({ ERP_FOLLOWUP_ENABLED: 'true', PUBLIC_LINK_BASE_URL: 'https://s.example', ERP_FOLLOWUP_CAMPO26: '' }).erpFollowup.campo26).not.toThrow();
    const config = loadConfig({ ERP_FOLLOWUP_ENABLED: 'true', PUBLIC_LINK_BASE_URL: 'https://sacp.example/', ERP_FOLLOWUP_CAMPO26: 'S', ERP_FOLLOWUP_CAMPO39: 'true' });
    expect(config.erpFollowup).toMatchObject({ enabled: true, publicBaseUrl: 'https://sacp.example', campo26: 'S', campo39: true });
  });

  it('Campo26 com mais de 1 caractere é recusado; sem usuário de escrita, usa a conexão do Cigam sem aviso', () => {
    expect(() => loadConfig({ ERP_FOLLOWUP_ENABLED: 'true', PUBLIC_LINK_BASE_URL: 'https://s.example', ERP_FOLLOWUP_CAMPO26: 'SN' })).toThrow(/CAMPO26/);
    const config = loadConfig({ ERP_FOLLOWUP_ENABLED: 'true', PUBLIC_LINK_BASE_URL: 'https://s.example', CIGAM_DB_USER: 'sacp' });
    expect(config.warnings.join(' ')).not.toMatch(/CIGAM_WRITE_DB_USER/);
    expect(config.databases.cigamWrite.user).toBe('sacp');
  });

  it('conexão de escrita do Cigam herda da leitura e aceita banco e usuário próprios', () => {
    const config = loadConfig({ CIGAM_DB_HOST: 'h', CIGAM_DB_NAME: 'CIGAM', CIGAM_DB_USER: 'leitura', CIGAM_WRITE_DB_NAME: 'CIGAM_HOMOLOG', CIGAM_WRITE_DB_USER: 'escrita' });
    expect(config.databases.cigamWrite).toMatchObject({ host: 'h', database: 'CIGAM_HOMOLOG', user: 'escrita' });
    expect(config.databases.cigam).toMatchObject({ database: 'CIGAM', user: 'leitura' });
  });

  it('produção: não exige usuário de escrita; exige TRUST_PROXY; usuário próprio sem senha é recusado', () => {
    const prod = { ...good, ERP_FOLLOWUP_ENABLED: 'true', PUBLIC_LINK_BASE_URL: 'https://s.example', TRUST_PROXY: '1', CIGAM_DB_USER: 'sacp' };
    expect(loadConfig(prod).databases.cigamWrite.user).toBe('sacp');
    expect(() => loadConfig({ ...prod, TRUST_PROXY: '' })).toThrow(/TRUST_PROXY/);
    expect(() => loadConfig({ ...prod, CIGAM_WRITE_DB_USER: 'escrita' })).toThrow(/CIGAM_WRITE_DB_PASSWORD/);
  });
});
