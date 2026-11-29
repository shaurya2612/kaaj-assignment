import { describe, expect, it } from 'vitest';
import { lenderCards, lendersNeedingPolicy, toLenderMatches } from '../result-rows';

const row = (lenderId: string, lenderName: string, status: string, fitScore: number, extra: Record<string, unknown> = {}) => ({
  result: {
    runId: `run-${lenderId}`,
    lenderId,
    policyVersionId: `v-${lenderId}`,
    status,
    eligible: status === 'eligible',
    summary: '',
    bestConfirmed: null,
    pendingBetter: null,
    fitScore,
    provisional: false,
    criteria: [],
    missingFields: [],
    alsoAsks: [],
    alsoNoted: [],
    carriedFromVersionId: null,
    createdAt: new Date(),
    ...extra,
  },
  lenderName,
  lenderSlug: lenderName.toLowerCase(),
  publishedAt: new Date(),
  runKind: 'submit',
  runAsOf: new Date(),
  runCreatedAt: new Date(),
});

describe('lenderCards', () => {
  it('ranks eligible, then needs more information, then not eligible, then failed checks, by fit score within each', () => {
    const cards = lenderCards({
      latest: [row('a', 'Apex', 'ineligible', 0), row('b', 'Birch', 'error', 0), row('c', 'Cedar', 'eligible', 60), row('d', 'Dune', 'needs_info', 70), row('e', 'Elm', 'eligible', 80)],
      history: [],
    } as never);
    expect(cards.map((c) => c.lenderName)).toEqual(['Elm', 'Cedar', 'Dune', 'Apex', 'Birch']);
  });

  it("attaches a lender's earlier results and flags a result changed by a policy re-check", () => {
    const latest = { ...row('a', 'Apex', 'eligible', 70), runKind: 'recheck' };
    const cards = lenderCards({ latest: [latest], history: [row('a', 'Apex', 'needs_info', 40)] } as never);
    expect(cards[0]).toMatchObject({ updatedAfterPolicyChange: true, earlierResults: [{ status: 'needs_info', fitScore: 40 }] });
  });
});

describe('toLenderMatches', () => {
  it('leaves out failed checks', () => {
    const cards = lenderCards({ latest: [row('a', 'Apex', 'error', 0), row('b', 'Birch', 'eligible', 50)], history: [] } as never);
    expect(toLenderMatches(cards).map((m) => m.lenderId)).toEqual(['b']);
  });
});

describe('lendersNeedingPolicy', () => {
  it('names only eligible lenders with a better pending program', () => {
    const tier = { key: 't', name: 'T', rank: 2, rateNote: null };
    const pending = { ...tier, rank: 1, missingFields: ['credit.paynet'] };
    const cards = lenderCards({
      latest: [
        row('a', 'Apex', 'eligible', 70, { bestConfirmed: tier, pendingBetter: pending }),
        row('b', 'Birch', 'eligible', 60, { bestConfirmed: tier }),
        row('c', 'Cedar', 'needs_info', 50, { pendingBetter: pending }),
      ],
      history: [],
    } as never);
    expect(lendersNeedingPolicy(toLenderMatches(cards))).toEqual(['a']);
  });
});
