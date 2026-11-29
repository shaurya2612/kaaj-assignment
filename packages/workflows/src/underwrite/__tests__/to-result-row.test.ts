import type { LenderMatch } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import { chunk, errorResultRow, LENDER_ERROR_SUMMARY, matchToResultRow } from '../to-result-row';

describe('to-result-row', () => {
  it('maps LenderMatch and child errors onto match_results rows and chunks batches', () => {
    const match: LenderMatch = {
      lenderId: 'l1',
      lenderName: 'Stearns',
      policyVersionId: 'v1',
      status: 'eligible',
      eligible: true,
      summary: 'Eligible for Tier 1.',
      bestConfirmed: { key: 't1', name: 'Tier 1', rank: 1, rateNote: null },
      pendingBetter: null,
      fitScore: 88,
      provisional: false,
      criteria: [],
      missingFields: [],
      alsoAsks: [],
      alsoNoted: [],
    };
    expect(matchToResultRow(match)).toMatchObject({
      lenderId: 'l1',
      policyVersionId: 'v1',
      status: 'eligible',
      eligible: true,
      bestProgramKey: 't1',
      fitScore: 88,
      error: null,
    });
    expect(errorResultRow('l2', 'v2', 'timeout')).toMatchObject({
      lenderId: 'l2',
      status: 'error',
      eligible: false,
      summary: LENDER_ERROR_SUMMARY,
      fitScore: 0,
      error: 'timeout',
    });
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
});
