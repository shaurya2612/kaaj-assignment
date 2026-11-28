import { describe, expect, it } from 'vitest';
import { lenderFieldImpact } from '../field-impact';
import { Policy, type PolicyInput } from '../policy';
import type { RuleInput } from '../rule';

const policy = (p: Omit<PolicyInput, 'lender'>) =>
  Policy.parse({ lender: { slug: 'test-lender', name: 'Test' }, ...p });

/** Stearns-like: lender-wide BK and industry rules, three tiers on FICO/PayNet, a no-PayNet variant. */
const stearnsLike = policy({
  programs: [
    { key: 'tier_1', name: 'Tier 1', rank: 1 },
    { key: 'tier_2', name: 'Tier 2', rank: 2 },
    { key: 'tier_3', name: 'Tier 3', rank: 3 },
  ],
  rules: [
    { program: null, operator: 'not_in', field: 'business.industry', value: ['oil_gas'], severity: 'hard' },
    { program: null, operator: 'max', field: 'guarantor.revolving_balance', value: 30000, severity: 'soft' },
    ...(['tier_1', 'tier_2', 'tier_3'] as const).flatMap((tier, i): RuleInput[] => [
      {
        program: tier,
        operator: 'min' as const,
        field: 'guarantor.fico',
        value: [725, 710, 700][i]!,
        severity: 'hard' as const,
        appliesWhen: { '!=': [{ var: 'credit.paynet' }, null] },
      },
      {
        program: tier,
        operator: 'min' as const,
        field: 'guarantor.fico',
        value: [735, 720, 710][i]!,
        severity: 'hard' as const,
        appliesWhen: { '==': [{ var: 'credit.paynet' }, null] },
      },
    ]),
  ],
});

describe('lenderFieldImpact', () => {
  it('gives a lender-wide hard rule full weight', () => {
    expect(lenderFieldImpact(stearnsLike)['business.industry']).toEqual({ weight: 1, hardRules: 1 });
  });

  it('counts a field once per lender, however many rules use it', () => {
    // FICO is in 6 hard rules across all 3 tiers: weight is capped at 1, but every rule is counted.
    expect(lenderFieldImpact(stearnsLike)['guarantor.fico']).toEqual({ weight: 1, hardRules: 6 });
  });

  it('counts fields in a condition like the rule they gate: PayNet decides which tier cutoffs apply', () => {
    expect(lenderFieldImpact(stearnsLike)['credit.paynet']).toEqual({ weight: 1, hardRules: 6 });
  });

  it('weights soft rules lightly', () => {
    expect(lenderFieldImpact(stearnsLike)['guarantor.revolving_balance']).toEqual({ weight: 0.25, hardRules: 0 });
  });

  it('gives a program-only hard rule the share of programs it gates', () => {
    // Apex-like: "50% revolving available" on A+, A and B, but not C.
    const apexLike = policy({
      programs: ['a_plus', 'a', 'b', 'c'].map((key, i) => ({ key, name: key, rank: i + 1 })),
      rules: ['a_plus', 'a', 'b'].map((program) => ({
        program,
        operator: 'min' as const,
        field: 'guarantor.revolving_available_pct',
        value: 50,
        severity: 'hard' as const,
      })),
    });
    expect(lenderFieldImpact(apexLike)['guarantor.revolving_available_pct']).toEqual({ weight: 0.75, hardRules: 3 });
  });

  it("counts a program's own condition as gating that program", () => {
    // Apex-like medical program: only applies to medical practices.
    const p = policy({
      programs: [
        { key: 'a', name: 'A', rank: 1 },
        { key: 'medical_a', name: 'Medical A', rank: 1, appliesWhen: { '==': [{ var: 'business.industry' }, 'medical'] } },
      ],
      rules: [],
    });
    expect(lenderFieldImpact(p)['business.industry']).toEqual({ weight: 0.5, hardRules: 0 });
  });

  it('reads lookup dimensions and expression variables; manual checks add nothing', () => {
    const p = policy({
      programs: [],
      rules: [
        {
          program: null,
          operator: 'lookup',
          field: 'loan.term_months',
          value: { dims: ['equipment.type', 'equipment.year'], rows: [{ when: [{ eq: 'x' }, { between: [2020, null] }], max: 60 }] },
          severity: 'hard',
        },
        {
          program: null,
          operator: 'expression',
          value: { '>=': [{ var: 'guarantor.industry_experience_years' }, 5] },
          message: 'Needs 5 years of industry experience',
          severity: 'hard',
        },
        {
          program: null,
          operator: 'manual',
          field: 'guarantor.license_type',
          message: 'Healthcare licence in good standing',
          severity: 'manual_check',
        },
      ],
    });
    const impact = lenderFieldImpact(p);
    expect(Object.keys(impact).sort()).toEqual([
      'equipment.type',
      'equipment.year',
      'guarantor.industry_experience_years',
      'loan.term_months',
    ]);
  });
});
