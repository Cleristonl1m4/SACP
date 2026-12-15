import { describe, expect, it } from 'vitest';
import { ELIGIBLE_ITEM_SQL } from './cigamRepository.js';
import { ELIGIBLE_CONTROLS } from '../domain/eligibility.js';

describe('ELIGIBLE_ITEM_SQL', () => {
  it('lê só a linha principal do item na FAITEMPE (Sequencia_dia = 0), sem duplicar a sequência', () => {
    expect(ELIGIBLE_ITEM_SQL).toMatch(/^i\.Sequencia_dia = 0 AND /);
  });

  it('mantém todos os controles elegíveis', () => {
    for (const control of ELIGIBLE_CONTROLS) expect(ELIGIBLE_ITEM_SQL).toContain(`N'${control}'`);
  });
});
