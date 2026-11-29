import { describe, expect, it } from 'vitest';
import { Rule } from '../../../policy/rule';
import { evalIsTrue } from '../is-true';

const rule = Rule.parse({ program: null, operator: 'is_true', field: 'guarantor.is_us_citizen', severity: 'hard' }) as Extract<Rule, { operator: 'is_true' }>;
const ctx = (val: unknown) => ({ features: { 'guarantor.is_us_citizen': val }, taxonomy: { industries: [], equipmentTypes: [] }, catalog: new Map() });

describe('evalIsTrue', () => {
  it('passes only when strictly true', () => {
    expect(evalIsTrue(rule, ctx(true)).outcome).toBe('pass');
    expect(evalIsTrue(rule, ctx(false)).outcome).toBe('fail');
  });
});
