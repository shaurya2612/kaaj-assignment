import { describe, expect, it } from 'vitest';
import { rankMatchResults } from '../rank-results';
import type { LenderMatch } from '../types';

const match = (overrides: Partial<LenderMatch> & Pick<LenderMatch, 'lenderName' | 'status' | 'fitScore'>): LenderMatch => ({
  lenderId: overrides.lenderName.toLowerCase(),
  policyVersionId: 'v1',
  eligible: overrides.status === 'eligible',
  summary: 'ok',
  bestConfirmed: null,
  pendingBetter: null,
  provisional: overrides.status === 'needs_info',
  criteria: [],
  missingFields: [],
  alsoAsks: [],
  alsoNoted: [],
  ...overrides,
});

describe('rankMatchResults', () => {
  it('groups eligible, then needs_info, then ineligible, ordered by fitScore desc then name', () => {
    const ranked = rankMatchResults([
      match({ lenderName: 'Advantage+', status: 'ineligible', fitScore: 0 }),
      match({ lenderName: 'Citizens', status: 'needs_info', fitScore: 90 }),
      match({ lenderName: 'Stearns', status: 'eligible', fitScore: 80 }),
      match({ lenderName: 'Falcon', status: 'eligible', fitScore: 80 }),
      match({ lenderName: 'Apex', status: 'eligible', fitScore: 85 }),
    ]);
    expect(ranked.map((r) => r.lenderName)).toEqual(['Apex', 'Falcon', 'Stearns', 'Citizens', 'Advantage+']);
  });
});
