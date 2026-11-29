import { describe, expect, it } from 'vitest';
import { Rule } from '../../../policy/rule';
import { evalIsFalse } from '../is-false';

const rule = Rule.parse({ program: null, operator: 'is_false', field: 'guarantor.has_bankruptcy', severity: 'hard' }) as Extract<Rule, { operator: 'is_false' }>;
const ctx = (val: unknown) => ({ features: { 'guarantor.has_bankruptcy': val }, taxonomy: { industries: [], equipmentTypes: [] }, catalog: new Map() });

describe('evalIsFalse', () => {
  it('passes only when strictly false', () => {
    expect(evalIsFalse(rule, ctx(false)).outcome).toBe('pass');
    expect(evalIsFalse(rule, ctx(true)).outcome).toBe('fail');
  });
});
