import { describe, expect, it } from 'vitest';
import { Policy, type PolicyInput } from '../policy';

/** A small slice of Stearns' credit box (stearns_bank.md), enough to exercise the schema. */
const stearnsSlice: PolicyInput = {
  lender: { slug: 'stearns-bank', name: 'Stearns Bank' },
  programs: [
    { key: 'tier_1', name: 'Tier 1', rank: 1 },
    { key: 'tier_2', name: 'Tier 2', rank: 2 },
  ],
  rules: [
    {
      program: null,
      operator: 'not_in',
      field: 'business.industry',
      value: ['gaming_gambling', 'oil_gas'],
      severity: 'hard',
      source: { page: 1, quote: 'Gaming/Gambling … Oil & Gas' },
    },
    {
      program: 'tier_1',
      operator: 'min',
      field: 'guarantor.fico',
      value: 725,
      severity: 'hard',
      appliesWhen: { '!=': [{ var: 'credit.paynet' }, null] },
    },
    {
      program: 'tier_1',
      operator: 'min',
      field: 'guarantor.fico',
      value: 735,
      severity: 'hard',
      appliesWhen: { '==': [{ var: 'credit.paynet' }, null] },
      source: { page: 1, quote: 'If no Paynet: FICO 735 720 710' },
    },
  ],
};

describe('Policy', () => {
  it('parses a policy with lender-wide and program rules', () => {
    const result = Policy.safeParse(stearnsSlice);
    expect(result.success).toBe(true);
    expect(result.data?.unmapped).toEqual([]);
  });

  it('rejects a rule that points at a program that does not exist', () => {
    const bad = { ...stearnsSlice, rules: [{ ...stearnsSlice.rules[1]!, program: 'tier_9' }] };
    const issues = Policy.safeParse(bad).error?.issues.map((i) => i.message);
    expect(issues).toEqual(['rule points at unknown program "tier_9"']);
  });

  it('rejects duplicate program keys', () => {
    const bad = {
      ...stearnsSlice,
      programs: [...stearnsSlice.programs, { key: 'tier_1', name: 'Tier 1 again', rank: 3 }],
    };
    expect(Policy.safeParse(bad).error?.issues[0]?.message).toBe('duplicate program key "tier_1"');
  });
});
