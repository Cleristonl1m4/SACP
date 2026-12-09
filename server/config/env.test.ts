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
