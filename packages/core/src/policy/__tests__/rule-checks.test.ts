import { describe, expect, it } from 'vitest';
import { BetweenRule, InRule, IsFalseRule, MinRule, NotInRule } from '../rule-checks';

const base = { program: null, severity: 'hard' as const };

describe('rule-checks', () => {
  it('MinRule parses Stearns Tier 1 FICO 725', () => {
    const rule = { ...base, program: 'tier_1', operator: 'min', field: 'guarantor.fico', value: 725 };
    expect(MinRule.safeParse(rule).success).toBe(true);
  });

  it('MinRule rejects a malformed field key', () => {
    expect(MinRule.safeParse({ ...base, operator: 'min', field: 'fico', value: 700 }).success).toBe(false);
  });

  it('BetweenRule rejects reversed bounds', () => {
    const result = BetweenRule.safeParse({ ...base, operator: 'between', field: 'loan.amount', value: [75000, 10000] });
    expect(result.error?.issues[0]?.message).toBe('the lower bound must not exceed the upper bound');
  });

  it('InRule and NotInRule need at least one value', () => {
    expect(InRule.safeParse({ ...base, operator: 'in', field: 'business.state', value: [] }).success).toBe(false);
    expect(NotInRule.safeParse({ ...base, operator: 'not_in', field: 'business.state', value: ['CA'] }).success).toBe(true);
  });

  it('IsFalseRule needs no value: Advantage+ "no bankruptcies"', () => {
    const rule = { ...base, operator: 'is_false', field: 'guarantor.has_bankruptcy' };
    expect(IsFalseRule.parse(rule).value).toBeNull();
  });
});
