import { describe, expect, it } from 'vitest';
import {
  brasiliaParts,
  fitsChar,
  followupHistory,
  followupSubject,
  formatMoney,
  parseItemSequence,
  publicLink,
  type AuthorizationSnapshot,
} from './followup.js';

const snapshot: AuthorizationSnapshot = {
  orderNumber: '332497',
  itemSequence: '2',
  orderDate: new Date('2026-12-10'),
  customerCode: '000024',
  customerName: 'Cliente',
  representativeCode: 'R1',
  representativeName: 'Rep',
  materialCode: '000123',
  specification: null,
  materialDescription: 'DESCRIÇÃO DO MATERIAL',
  quantity: 1,
  itemTotal: 1234.56,
  percent: 2.5,
  previousPercent: null,
  responsibleUserId: 'E92',
  responsibleName: 'NOME DO RESPONSÁVEL',
  confirmedAt: new Date('2026-12-14T15:18:12Z'),
};

describe('acompanhamento no Cigam', () => {
  it('assunto: autorização nova e substituição', () => {
    expect(followupSubject(snapshot)).toBe('SACP - Comissão 2,50% autorizada');
    expect(followupSubject({ percent: 2.5, previousPercent: 1.5 })).toBe('SACP - Comissão alterada de 1,50% para 2,50%');
  });

  it('histórico no formato aprovado, com o link no fim', () => {
    const history = followupHistory({ ...snapshot, previousPercent: 1.5 }, 'https://x/comissao/#t');
    expect(history.split('\r\n')).toEqual([
      'Comissão autorizada pelo SACP',
      'Pedido: 332497 - Item: 2',
      'Material: 000123 - DESCRIÇÃO DO MATERIAL',
      'Valor do item: R$ 1.234,56',
      'Comissão: 2,50% (anterior: 1,50%)',
      'Autorizado por: NOME DO RESPONSÁVEL em 14/12/2026 às 12:18',
      'Detalhes: https://x/comissao/#t',
    ]);
  });

  it('histórico não deixa texto do ERP quebrar linhas e cabe em varchar(2001)', () => {
    const history = followupHistory({ ...snapshot, materialDescription: 'A\r\nB  C'.repeat(400), responsibleName: 'N'.repeat(900) }, 'https://x/comissao/#t');
    expect(history.split('\r\n')).toHaveLength(7);
    expect(history.length).toBeLessThanOrEqual(2001);
    expect(history.endsWith('Detalhes: https://x/comissao/#t')).toBe(true);
  });

  it('data e hora de Brasília (Hora HHMMSS)', () => {
    expect(brasiliaParts(new Date('2026-12-14T15:18:12Z'))).toEqual({ date: '2026-12-14', time: '121812', display: '14/12/2026 às 12:18' });
    // 01:30 UTC ainda é o dia anterior em Brasília.
    expect(brasiliaParts(new Date('2026-12-15T01:30:00Z')).date).toBe('2026-12-14');
  });

  it('valor sem espaço especial do Intl', () => {
    expect(formatMoney(1234.56)).toBe('R$ 1.234,56');
  });

  it('link público leva o token no fragmento', () => {
    expect(publicLink('https://sacp.example/', 'abc')).toBe('https://sacp.example/comissao/#abc');
  });

  it('sequência do item e tamanhos fixos do Cigam', () => {
    expect(parseItemSequence(' 2 ')).toBe(2);
    expect(parseItemSequence('2.5')).toBeNull();
    expect(parseItemSequence('0')).toBeNull();
    expect(fitsChar('E92', 3)).toBe(true);
    expect(fitsChar('ABCD', 3)).toBe(false);
    expect(fitsChar('  ', 3)).toBe(false);
  });
});
