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

  it('fills defaults for unmapped clauses and the core checklist (D-043)', () => {
    const policy = Policy.parse({ ...stearnsSlice, unmapped: [{ source: { page: 1, quote: 'Crypto mining' }, reason: 'no code' }] });
    expect(policy.unmapped[0]).toMatchObject({ category: 'unmapped', kind: null, term: null, candidatesConsidered: [], fairLendingConcern: null });
    expect(policy.coreChecklist).toEqual([]);
  });

  it('keeps text that is not a requirement, with a kind that matches its category', () => {
    const boiler = { source: { page: 2, quote: 'Member FDIC' }, reason: 'disclosure', category: 'not_a_requirement', kind: 'boilerplate' };
    expect(Policy.safeParse({ ...stearnsSlice, unmapped: [boiler] }).success).toBe(true);
    const wrong = { ...boiler, kind: 'field' };
    expect(Policy.safeParse({ ...stearnsSlice, unmapped: [wrong] }).error?.issues[0]?.message).toBe('kind must match the category');
  });

  it('keeps uncovered page text, which has no kind (D-047)', () => {
    const uncovered = { source: { page: 1, quote: 'No PayNet on file?' }, reason: 'nothing quotes it', category: 'uncovered' };
    expect(Policy.safeParse({ ...stearnsSlice, unmapped: [uncovered] }).success).toBe(true);
    expect(Policy.safeParse({ ...stearnsSlice, unmapped: [{ ...uncovered, kind: 'other' }] }).success).toBe(false);
  });

  it('records a fair-lending concern on a proposed field (D-039)', () => {
    const married = { source: { page: 2, quote: 'married guarantors' }, reason: 'marital status', kind: 'field', fairLendingConcern: 'marital status is protected' };
    expect(Policy.parse({ ...stearnsSlice, unmapped: [married] }).unmapped[0]?.fairLendingConcern).toBe('marital status is protected');
  });

  it('checks the core checklist entries', () => {
    const ok = { field: 'credit.paynet', status: 'not_mentioned' };
    expect(Policy.parse({ ...stearnsSlice, coreChecklist: [ok] }).coreChecklist).toEqual([{ ...ok, note: null }]);
    expect(Policy.safeParse({ ...stearnsSlice, coreChecklist: [{ ...ok, status: 'maybe' }] }).success).toBe(false);
  });
});
