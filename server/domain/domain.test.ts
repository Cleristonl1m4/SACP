import { describe, expect, it } from 'vitest';
import { buildReplacementConflict } from './conflict.js';
import { ELIGIBLE_CONTROLS, isEligibleControl, isExcludedCustomer, isExcludedOrder } from './eligibility.js';
import { isValidPercent } from './percent.js';
import { accessLoginKey, canAuthorize, canBrowseOrders, canViewReport, roleFromProfile } from './roles.js';
import { escapeLike, isValidLineSequence, isValidOrderNumber, looksLikeEmail } from './validation.js';

describe('percentual', () => {
  it.each([0, 100, 2.5, 99.99])('aceita %s', (v) => expect(isValidPercent(v)).toBe(true));
  it.each([2.555, -1, 100.01, NaN, Infinity, '5', null])('rejeita %s', (v) => expect(isValidPercent(v)).toBe(false));
});

describe('elegibilidade', () => {
  it('lista os controles elegíveis', () => {
    expect([...ELIGIBLE_CONTROLS]).toEqual(['20', '15', '16', '17', '25', '30', '50', '21', '55', '56', '35', '40']);
    expect(isEligibleControl('15')).toBe(true);
    expect(isEligibleControl('30')).toBe(true);
    expect(isEligibleControl('50 ')).toBe(true);
    for (const control of ['21', '55', '56', '35', '40']) expect(isEligibleControl(control)).toBe(true);
    expect(isEligibleControl('22')).toBe(false);
    expect(isEligibleControl('99')).toBe(false);
  });

  it('cliente 101 fica fora do SACP (com ou sem espaços do char)', () => {
    expect(isExcludedCustomer('101')).toBe(true);
    expect(isExcludedCustomer('101   ')).toBe(true);
    expect(isExcludedCustomer('1010')).toBe(false);
    expect(isExcludedCustomer('10')).toBe(false);
    expect(isExcludedCustomer(null)).toBe(false);
  });

  it('pedidos com prefixo CT ficam fora do SACP', () => {
    expect(isExcludedOrder('CT347441')).toBe(true);
    expect(isExcludedOrder(' ct347441 ')).toBe(true);
    expect(isExcludedOrder('347441')).toBe(false);
    expect(isExcludedOrder('EC012345')).toBe(false);
    expect(isExcludedOrder(null)).toBe(false);
    expect(ELIGIBLE_CONTROLS.every((control) => /^\d+$/.test(control))).toBe(true);
  });
});

describe('perfis do cadastro de acesso', () => {
  it('mapeia os perfis do SACP', () => {
    expect(roleFromProfile('Administrador')).toBe('administrador');
    expect(roleFromProfile('Autorizador')).toBe('autorizador');
    expect(roleFromProfile('Consulta')).toBe('consulta');
  });
  it('perfil desconhecido, com grafia diferente ou herdado do prototype é recusado', () => {
    for (const profile of ['administrador', 'AUTORIZADOR', ' Consulta', 'Gestor', '', 'toString', 'constructor', null, 30]) {
      expect(roleFromProfile(profile)).toBeNull();
    }
  });
  it('autorizador e administrador podem autorizar; consulta não', () => {
    expect(canAuthorize('administrador')).toBe(true);
    expect(canAuthorize('autorizador')).toBe(true);
    expect(canAuthorize('consulta')).toBe(false);
    expect(canAuthorize(undefined)).toBe(false);
    // Lista de pedidos e filtros de representante, cliente e período: só o Administrador.
    expect(canBrowseOrders('administrador')).toBe(true);
    expect(canBrowseOrders('autorizador')).toBe(false);
    expect(canBrowseOrders('consulta')).toBe(false);
    expect(canBrowseOrders(undefined)).toBe(false);
    // Relatório de comissões: Administrador e Consulta; o Autorizador não acessa.
    expect(canViewReport('administrador')).toBe(true);
    expect(canViewReport('consulta')).toBe(true);
    expect(canViewReport('autorizador')).toBe(false);
    expect(canViewReport(undefined)).toBe(false);
  });
  it('chave do cadastro é o login Cigam em maiúsculas, sem espaços nas pontas', () => {
    expect(accessLoginKey(' cleristonl ')).toBe('CLERISTONL');
  });
});

describe('validação de pedido e sequência', () => {
  it('pedido', () => {
    expect(isValidOrderNumber('12345')).toBe(true);
    expect(isValidOrderNumber('1'.repeat(20))).toBe(true);
    expect(isValidOrderNumber('1'.repeat(21))).toBe(false);
    expect(isValidOrderNumber('EC012345')).toBe(true);
    expect(isValidOrderNumber('CT012345')).toBe(true);
    expect(isValidOrderNumber('346999      ')).toBe(false);
    expect(isValidOrderNumber('12-34')).toBe(false);
    expect(isValidOrderNumber('1 OR 1=1')).toBe(false);
    expect(isValidOrderNumber('')).toBe(false);
  });
  it('sequência', () => {
    expect(isValidLineSequence('1')).toBe(true);
    expect(isValidLineSequence('1.5')).toBe(true);
    expect(isValidLineSequence('1.')).toBe(false);
    expect(isValidLineSequence('-1')).toBe(false);
    expect(isValidLineSequence('1'.repeat(41))).toBe(false);
  });
});

describe('escapeLike', () => {
  it('escapa %, _, [ e a barra', () => {
    expect(escapeLike('50%_[a]\\')).toBe('50\\%\\_\\[a]\\\\');
    expect(escapeLike('normal')).toBe('normal');
  });
});

describe('conflito', () => {
  it('monta replacements com percentuais anterior e solicitado', () => {
    const body = buildReplacementConflict('100', ['1'], new Map([['1', 3]]), new Map([['1', 5], ['2', 1]]));
    expect(body.replacements).toEqual([
      { orderNumber: '100', lineSequence: '1', previousPercent: 3, requestedPercent: 5 },
    ]);
  });
});

describe('login sem e-mail', () => {
  it.each(['usuario@exemplo.com.br', 'a@b', '@usuario', 'usuario@'])('trata %s como e-mail', (value) => {
    expect(looksLikeEmail(value)).toBe(true);
  });

  it.each(['GILMARFERR', 'usuario.teste', 'USU_01'])('aceita o nome de usuário %s', (value) => {
    expect(looksLikeEmail(value)).toBe(false);
  });
});
