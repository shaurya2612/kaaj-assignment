import { LenderSeed } from '@lender-match/db';
import { describe, expect, it } from 'vitest';
import { answerKeyOf, formatScores, lenderScore } from '../evaluate-extraction';

const seed = LenderSeed.parse({
  guidelineFile: 'north_bank.md',
  policy: {
    lender: { slug: 'north-bank', name: 'North Bank' },
    programs: [{ key: 'tier_1', name: 'Tier 1', rank: 1 }],
    rules: [
      { program: 'tier_1', operator: 'min', field: 'guarantor.fico', value: 700, severity: 'hard', source: { page: 1, quote: 'FICO 700' } },
      { program: null, operator: 'max', field: 'loan.amount', value: 75000, severity: 'hard', source: { page: 1, quote: '$75,000' } },
      { program: null, operator: 'is_true', field: 'guarantor.is_us_citizen', severity: 'hard', source: { page: 1, quote: 'US Citizen only' } },
    ],
    unmapped: [{ source: { page: 1, quote: 'Homeownership required' }, reason: 'no field', kind: 'field', term: 'homeownership' }],
  },
});

/** What the model wrote: one rule exact, one with another value, one extra; the citizenship rule missing. */
const output = {
  programs: [{ key: 't1', name: 'Tier 1', rank: 1 }],
  rules: [
    { program: 't1', operator: 'min', field: 'guarantor.fico', value: 700, appliesWhen: null, severity: 'hard' },
    { program: null, operator: 'max', field: 'loan.amount', value: 50000, appliesWhen: null, severity: 'hard' },
    { program: null, operator: 'max', field: 'equipment.age_years', value: 10, appliesWhen: null, severity: 'hard' },
  ],
  unmapped: [],
  notRequirements: [{ kind: 'boilerplate' }],
};

describe('answerKeyOf', () => {
  it('gives the reviewed policy in the scorer’s shape, with empty values as null', () => {
    const key = answerKeyOf(seed);
    expect(key.rules.map((r) => r.value)).toEqual([700, 75000, null]);
    expect(key.unmapped).toEqual([{ kind: 'field', term: 'homeownership' }]);
    expect(key.notRequirements).toEqual([]);
  });
});

describe('lenderScore', () => {
  it('counts exact and close rules, and precision and recall over them (D-071)', () => {
    expect(lenderScore(seed, output)).toEqual({ slug: 'north-bank', expected: 3, got: 3, exact: 1, close: 1, precision: 1 / 3, recall: 1 / 3 });
  });

  it('scores an empty output as nothing found', () => {
    expect(lenderScore(seed, {})).toMatchObject({ got: 0, exact: 0, precision: 0, recall: 0 });
  });
});

describe('formatScores', () => {
  it('prints one row per lender and a pooled total', () => {
    const table = formatScores([lenderScore(seed, output), { ...lenderScore(seed, output), slug: 'south-bank', exact: 3, got: 3, precision: 1, recall: 1 }]);
    const lines = table.split('\n');
    expect(lines[0]).toMatch(/^Lender\s+Reviewed\s+Extracted\s+Exact\s+Close\s+Precision\s+Recall$/);
    expect(lines[1]).toMatch(/^north-bank\s+3\s+3\s+1\s+1\s+33%\s+33%$/);
    expect(lines.at(-1)).toMatch(/^All lenders\s+6\s+6\s+4\s+2\s+67%\s+67%$/);
  });
});
