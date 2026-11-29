import { describe, expect, it } from 'vitest';
import type { JsonLogic } from '../schema';
import { evaluateJsonLogic, toNested } from '../evaluate';

describe('toNested', () => {
  it('turns dotted keys into nested objects', () => {
    expect(toNested({ 'loan.amount': 85000, 'loan.term_months': 60, 'credit.paynet': 672 })).toEqual({
      loan: { amount: 85000, term_months: 60 },
      credit: { paynet: 672 },
    });
  });
});

describe('evaluateJsonLogic', () => {
  it('evaluates against a flat feature map', () => {
    const apexBand = { '<=': [50000, { var: 'loan.amount' }, 100000] };
    expect(evaluateJsonLogic(apexBand, { 'loan.amount': 85000 })).toEqual({ status: 'ok', value: true });
    expect(evaluateJsonLogic(apexBand, { 'loan.amount': 150000 })).toEqual({ status: 'ok', value: false });
  });

  it('reports missing fields instead of evaluating (UNKNOWN, not FAIL: D-016)', () => {
    const rule = { '>=': [{ var: 'guarantor.revolving_available_pct' }, 50] };
    expect(evaluateJsonLogic(rule, {})).toEqual({ status: 'missing', fields: ['guarantor.revolving_available_pct'] });
    expect(evaluateJsonLogic(rule, { 'guarantor.revolving_available_pct': null })).toMatchObject({ status: 'missing' });
  });

  it('treats a deliberate null test as an answer: Stearns "If no Paynet" (D-028)', () => {
    const noPaynet = { '==': [{ var: 'credit.paynet' }, null] };
    expect(evaluateJsonLogic(noPaynet, {})).toEqual({ status: 'ok', value: true });
    expect(evaluateJsonLogic(noPaynet, { 'credit.paynet': 672 })).toEqual({ status: 'ok', value: false });
  });

  it('still reports other missing fields alongside a null test', () => {
    const logic: JsonLogic = {
      and: [{ '==': [{ var: 'credit.paynet' }, null] }, { '>=': [{ var: 'guarantor.fico' }, 735] }],
    };
    expect(evaluateJsonLogic(logic, {})).toEqual({ status: 'missing', fields: ['guarantor.fico'] });
  });

  it('supports the custom ratio operator: Falcon comparable credit ≥ 70%', () => {
    const ratio = { '>=': [{ ratio: [{ var: 'credit.largest_comparable_credit' }, { var: 'loan.amount' }] }, 0.7] };
    const features = { 'credit.largest_comparable_credit': 90000, 'loan.amount': 85000 };
    expect(evaluateJsonLogic(ratio, features)).toEqual({ status: 'ok', value: true });
    const lower = { ...features, 'credit.largest_comparable_credit': 50000 };
    expect(evaluateJsonLogic(ratio, lower)).toEqual({ status: 'ok', value: false });
  });
});
