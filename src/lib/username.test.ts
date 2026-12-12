import { describe, expect, it } from 'vitest';
import { looksLikeEmail } from './username';

describe('looksLikeEmail', () => {
  it.each(['usuario@exemplo.com.br', 'a@b', '@usuario'])('detecta e-mail em %s', (value) => {
    expect(looksLikeEmail(value)).toBe(true);
  });

  it.each(['GILMARFERR', 'usuario.teste', ''])('não trata %j como e-mail', (value) => {
    expect(looksLikeEmail(value)).toBe(false);
  });
});
