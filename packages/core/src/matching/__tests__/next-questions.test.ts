import { describe, expect, it } from 'vitest';
import type { FieldDefinition } from '../../fields/field-definition';
import { Policy } from '../../policy/policy';
import { rankNextQuestions } from '../next-questions';
import type { LenderMatch } from '../types';

const f = (overrides: Partial<FieldDefinition> & Pick<FieldDefinition, 'key' | 'tier'>): FieldDefinition => ({
  label: overrides.key,
  question: `${overrides.key}?`,
  helpText: null,
  inputType: 'number',
  unit: null,
  optionsSource: null,
  options: null,
  validation: null,
  scope: 'profile',
  enrichableFrom: [],
  derivedFrom: null,
  askWhen: null,
  createdFromDocumentId: null,
  ...overrides,
});

const catalog: FieldDefinition[] = [
  f({ key: 'credit.paynet', tier: 'core' }),
  f({ key: 'guarantor.years_licensed', tier: 'extended' }),
  f({ key: 'business.trucks_operated', tier: 'extended', askWhen: { '==': [{ var: 'business.industry' }, 'trucking'] } }),
  f({ key: 'credit.largest_comparable_credit', tier: 'core' }),
  f({ key: 'loan.amount', tier: 'core', scope: 'deal' }),
  f({ key: 'credit.comparable_credit_ratio', tier: 'derived', derivedFrom: { fields: ['credit.largest_comparable_credit', 'loan.amount'], description: 'ratio' } }),
];

const apexPolicy = Policy.parse({
  lender: { slug: 'apex', name: 'Apex' },
  programs: [
    { key: 'a', name: 'A', rank: 1 },
    { key: 'b', name: 'B', rank: 2 },
    { key: 'c', name: 'C', rank: 3 },
  ],
  rules: [],
});

const match = (overrides: Partial<LenderMatch> & Pick<LenderMatch, 'lenderId' | 'status'>): LenderMatch => ({
  lenderName: overrides.lenderId,
  policyVersionId: 'v1',
  eligible: overrides.status === 'eligible',
  summary: 'ok',
  bestConfirmed: null,
  pendingBetter: null,
  fitScore: 50,
  provisional: overrides.status === 'needs_info',
  criteria: [],
  missingFields: [],
  alsoAsks: [],
  alsoNoted: [],
  ...overrides,
});

describe('rankNextQuestions', () => {
  it('scores needs_info blockers as 1, pendingBetter gains by rank share, soft unknowns as 0.25, and skips ineligible/out-of-play', () => {
    const ranked = rankNextQuestions({
      catalog,
      taxonomy: { industries: [], equipmentTypes: [] },
      features: { 'business.industry': 'construction', 'loan.amount': 120000 },
      policies: [{ lenderId: 'apex', policy: apexPolicy }],
      matches: [
        match({
          lenderId: 'falcon',
          status: 'needs_info',
          pendingBetter: { key: 'std', name: 'Std', rank: 1, rateNote: null, missingFields: ['credit.paynet', 'business.trucks_operated'] },
        }),
        match({
          lenderId: 'apex',
          status: 'eligible',
          bestConfirmed: { key: 'c', name: 'C', rank: 3, rateNote: null },
          pendingBetter: { key: 'a', name: 'A', rank: 1, rateNote: null, missingFields: ['credit.paynet'] },
        }),
        match({
          lenderId: 'advantage',
          status: 'eligible',
          bestConfirmed: { key: 'default', name: 'Standard', rank: 1, rateNote: null },
          criteria: [
            {
              program: null,
              field: 'credit.comparable_credit_ratio',
              operator: 'min',
              severity: 'soft',
              outcome: 'unknown',
              message: 'Needs comparable credit',
              headroom: null,
              missingFields: ['credit.comparable_credit_ratio'],
              source: null,
            },
          ],
        }),
        match({
          lenderId: 'blocked',
          status: 'ineligible',
          pendingBetter: { key: 'x', name: 'X', rank: 1, rateNote: null, missingFields: ['guarantor.years_licensed'] },
        }),
      ],
    });

    expect(ranked.map((q) => [q.field, q.score, q.reason])).toEqual([
      ['credit.paynet', 1.667, "Could change 2 lenders' answers"],
      ['credit.largest_comparable_credit', 0.25, "Could change 1 lender's answer"],
    ]);
  });
});
