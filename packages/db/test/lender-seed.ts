/** A small reviewed lender policy, as seed data, for the seed tests. Uses the fields `useTestDb` creates plus one extended question. */
import { LenderSeed, type LenderSeedInput } from '../src/seed/lender-seed';

const src = (quote: string) => ({ page: 1, quote });

export const seedInput = (over: Partial<LenderSeedInput> = {}): LenderSeedInput => ({
  guidelineFile: 'north_bank.md',
  policy: {
    lender: { slug: 'north-bank', name: 'North Bank' },
    programs: [{ key: 'tier_1', name: 'Tier 1', rank: 1, source: src('Tier 1') }],
    rules: [
      { program: 'tier_1', operator: 'min', field: 'guarantor.fico', value: 700, severity: 'hard', source: src('FICO 700'), reviewStatus: 'approved' },
      { program: null, operator: 'max', field: 'loan.amount', value: 75000, severity: 'hard', source: src('Up to $75,000'), reviewStatus: 'edited' },
      { program: null, operator: 'is_true', field: 'guarantor.owns_home', value: null, severity: 'hard', source: src('Homeownership required'), reviewStatus: 'edited' },
      { program: null, operator: 'manual', field: null, value: null, severity: 'manual_check', message: 'Call the lender.', source: null, reviewStatus: 'edited' },
    ],
    unmapped: [
      { source: src('Homeownership required'), reason: 'no field', kind: 'field', term: 'homeownership' },
      { source: src('Call us anytime'), reason: 'contact', category: 'not_a_requirement', kind: 'lender_process' },
      { source: src('Subject to credit approval'), reason: 'boilerplate', kind: 'field' },
    ],
  },
  decisions: [
    { clause: 0, resolution: 'new_field', rule: 2 },
    { clause: 2, resolution: 'dismissed', note: 'Boilerplate, not a rule.' },
  ],
  reviewerSources: [{ rule: 3, note: 'Lender email, 1 Dec' }],
  fields: [{ key: 'guarantor.owns_home', label: 'Owns home', question: 'Does the guarantor own their home?', inputType: 'boolean', tier: 'extended', scope: 'profile' }],
  ...over,
});

export const SEED: LenderSeed = LenderSeed.parse(seedInput());
