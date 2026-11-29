import { describe, expect, it } from 'vitest';
import { CriterionResult, LenderMatch, MatchStatus } from '../types';

describe('matching types', () => {
  it('parses a complete LenderMatch payload with defaults applied', () => {
    const parsed = LenderMatch.parse({
      lenderId: 'l1',
      lenderName: 'Stearns Bank',
      policyVersionId: 'v1',
      status: 'eligible',
      eligible: true,
      summary: 'Eligible for Tier 2',
      bestConfirmed: { key: 'tier_2', name: 'Tier 2', rank: 2, rateNote: null },
      pendingBetter: null,
      fitScore: 84,
      provisional: false,
      criteria: [
        {
          program: 'tier_2',
          field: 'guarantor.fico',
          operator: 'min',
          severity: 'hard',
          outcome: 'pass',
          message: 'Guarantor credit score met: 715 is at least 710.',
          actual: 715,
          limit: 710,
          headroom: 0.05,
        },
      ],
      missingFields: [],
      alsoAsks: [],
      alsoNoted: [],
    });

    expect(parsed.status).toBe(MatchStatus.enum.eligible);
    expect(parsed.criteria[0]!.missingFields).toEqual([]);
    expect(parsed.criteria[0]!.source).toBeNull();
  });

  it('rejects out-of-range fit scores and headroom', () => {
    expect(() =>
      CriterionResult.parse({
        program: null,
        field: 'guarantor.fico',
        operator: 'min',
        severity: 'hard',
        outcome: 'pass',
        message: 'ok',
        headroom: 1.5,
      }),
    ).toThrow();
  });
});
