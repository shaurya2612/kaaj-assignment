import { describe, expect, it } from 'vitest';
import { Rule } from '../../../policy/rule';
import { evalMax } from '../max';

const rule = Rule.parse({ program: null, operator: 'max', field: 'loan.amount', value: 75000, severity: 'hard' });
const ctx = (amount: unknown) => ({ features: { 'loan.amount': amount }, taxonomy: { industries: [], equipmentTypes: [] }, catalog: new Map() });

describe('evalMax', () => {
  it('passes at or below maximum with headroom, and fails above', () => {
    expect(evalMax(rule as Extract<Rule, { operator: 'max' }>, ctx(60000))).toEqual({
      outcome: 'pass',
      actual: 60000,
      limit: 75000,
      headroom: 0.2,
    });
    expect(evalMax(rule as Extract<Rule, { operator: 'max' }>, ctx(120000))).toEqual({
      outcome: 'fail',
      actual: 120000,
      limit: 75000,
      headroom: null,
    });
  });
});
