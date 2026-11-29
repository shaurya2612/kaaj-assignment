import { describe, expect, it } from 'vitest';
import { Rule } from '../../../policy/rule';
import { evalMin } from '../min';

const rule = Rule.parse({ program: null, operator: 'min', field: 'guarantor.fico', value: 700, severity: 'hard' });
const ctx = (fico: unknown) => ({ features: { 'guarantor.fico': fico }, taxonomy: { industries: [], equipmentTypes: [] }, catalog: new Map() });

describe('evalMin', () => {
  it('passes at or above minimum with normalized headroom, and fails below', () => {
    expect(evalMin(rule as Extract<Rule, { operator: 'min' }>, ctx(750))).toEqual({
      outcome: 'pass',
      actual: 750,
      limit: 700,
      headroom: 0.5,
    });
    expect(evalMin(rule as Extract<Rule, { operator: 'min' }>, ctx(700)).headroom).toBe(0);
    expect(evalMin(rule as Extract<Rule, { operator: 'min' }>, ctx(695))).toEqual({
      outcome: 'fail',
      actual: 695,
      limit: 700,
      headroom: null,
    });
  });
});
