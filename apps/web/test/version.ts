/** A small draft policy for review-screen tests, with the API answers the screen needs. */
import type { Clause, ReviewRule, Version } from '@/lib/api-types';
import { FIELDS, TAXONOMY } from './catalog';

const common = { appliesWhen: null, whenMissing: 'unknown', message: null, reviewStatus: 'pending', confidence: 90, terms: [], flags: [] };

export const rule = (r: Partial<ReviewRule> & Record<string, unknown>): ReviewRule =>
  ({ ...common, program: null, original: null, source: { page: 1, quote: 'Minimum FICO 680.' }, ...r }) as ReviewRule;

export const clause = (c: Partial<Clause>): Clause => ({
  id: 'c1',
  category: 'unmapped',
  source: { page: 1, quote: 'No judgments over $25,000.' },
  reason: 'guarantor.has_judgments only records whether one exists.',
  kind: 'field',
  term: 'judgments over $25,000',
  fairLendingConcern: null,
  resolution: null,
  resolutionNote: null,
  resolvedRuleId: null,
  ...c,
});

export const VERSION: Version = {
  id: 'v1',
  lenderId: 'l1',
  lender: { id: 'l1', name: 'Cedar Medical Finance', slug: 'cedar-medical-finance' },
  versionNo: 2,
  status: 'draft',
  sourceDocumentId: 'd1',
  publishedAt: null,
  programs: [
    { id: 'p2', key: 'new', name: 'New Practice', rank: 2, appliesWhen: null, description: 'Under 2 years.', rateNote: null, source: { page: 1, quote: 'New Practice' } },
    {
      id: 'p1',
      key: 'est',
      name: 'Established Practice',
      rank: 1,
      appliesWhen: { '>=': [{ var: 'business.years_in_business' }, 3] },
      description: null,
      rateNote: 'Rates from 7.25%.',
      source: { page: 1, quote: 'Established Practice' },
    },
  ],
  rules: [
    rule({ id: 'r1', operator: 'min', field: 'guarantor.fico', value: 680, severity: 'hard', program: 'est' }),
    rule({
      id: 'r2',
      operator: 'max',
      field: 'loan.amount',
      value: 750000,
      severity: 'hard',
      source: { page: 2, quote: 'Loans up to $750,000.' },
      flags: [{ code: 'number_not_in_quote', message: '75000 isn’t in the quote.' }],
    }),
    rule({ id: 'r3', operator: 'not_in', field: 'business.state', value: ['NV'], severity: 'hard', reviewStatus: 'approved' }),
  ],
  unmapped: [
    clause({ id: 'c1' }),
    clause({ id: 'c2', source: { page: 1, quote: 'Public assistance is not eligible.' }, fairLendingConcern: 'Excludes people on public assistance.', reason: null }),
    clause({ id: 'c3', resolution: 'dismissed', resolutionNote: 'Covered elsewhere.', source: { page: 2, quote: 'Call to discuss.' } }),
    clause({ id: 'c4', category: 'uncovered', source: { page: 2, quote: 'All rights reserved.' } }),
  ],
  coreChecklist: [
    { field: 'guarantor.fico', status: 'covered', note: null },
    { field: 'guarantor.has_judgments', status: 'ambiguous', note: 'Sets an amount, but guarantor.has_judgments is yes/no.' },
    { field: 'loan.amount', status: 'not_mentioned', note: null },
  ],
};

/** The GET answers the review page needs. */
export const reviewApi = (version: Version = VERSION) => ({
  [`GET /versions/${version.id}`]: version,
  [`GET /field-definitions?versionId=${version.id}`]: FIELDS,
  'GET /taxonomy': TAXONOMY,
});
