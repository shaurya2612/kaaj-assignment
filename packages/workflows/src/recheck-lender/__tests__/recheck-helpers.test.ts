import { describe, expect, it } from 'vitest';
import { buildCarriedRow } from '../recheck-helpers';

describe('buildCarriedRow', () => {
  it('copies the prior result onto the new policyVersionId with carriedFromVersionId and optional alsoAsks override', () => {
    const row = buildCarriedRow(
      {
        id: 'r1',
        runId: 'run-old',
        lenderId: 'l1',
        policyVersionId: 'v1',
        status: 'eligible',
        eligible: true,
        summary: 'Eligible for Tier 1.',
        bestProgramKey: 't1',
        bestConfirmed: { key: 't1', name: 'Tier 1', rank: 1, rateNote: null },
        pendingProgramKey: null,
        pendingBetter: null,
        fitScore: 84,
        provisional: false,
        criteria: [],
        missingFields: [],
        alsoAsks: [{ kind: 'doc_requirement', message: 'Old doc', source: null }],
        alsoNoted: [],
        carriedFromVersionId: null,
        error: null,
        createdAt: new Date(),
      },
      'v2',
      [{ kind: 'doc_requirement', message: 'New doc', source: null }],
    );

    expect(row).toMatchObject({
      policyVersionId: 'v2',
      carriedFromVersionId: 'v1',
      status: 'eligible',
      fitScore: 84,
      alsoAsks: [{ kind: 'doc_requirement', message: 'New doc', source: null }],
    });
  });
});
