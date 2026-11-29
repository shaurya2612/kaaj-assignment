import { describe, expect, it } from 'vitest';
import { Rule } from '../../../policy/rule';
import { evalBetween } from '../between';

const rule = Rule.parse({ program: 'a', operator: 'between', field: 'loan.amount', value: [10000, 100000], severity: 'hard' });
const ctx = (amount: unknown) => ({ features: { 'loan.amount': amount }, taxonomy: { industries: [], equipmentTypes: [] }, catalog: new Map() });

describe('evalBetween', () => {
  it('passes within inclusive bounds and fails outside', () => {
    const pass = evalBetween(rule as Extract<Rule, { operator: 'between' }>, ctx(50000));
    expect(pass.outcome).toBe('pass');
    expect(pass.headroom).toBeCloseTo(0.5);
    expect(evalBetween(rule as Extract<Rule, { operator: 'between' }>, ctx(10000)).outcome).toBe('pass');
    expect(evalBetween(rule as Extract<Rule, { operator: 'between' }>, ctx(9999)).outcome).toBe('fail');
    expect(evalBetween(rule as Extract<Rule, { operator: 'between' }>, ctx(100001)).outcome).toBe('fail');
  });
});
