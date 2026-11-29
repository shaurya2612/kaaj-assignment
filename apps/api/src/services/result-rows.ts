/** Turns stored match-result rows into the results page's lender cards, ranked (D-078, D-084). */
import type { LenderMatch, MatchResultStatus } from '@lender-match/core';
import type { createMatchResultRepo } from '@lender-match/db';

type Stored = Awaited<ReturnType<ReturnType<typeof createMatchResultRepo>['latestForApplication']>>;
type StoredRow = Stored['latest'][number];

const STATUS_ORDER: Record<MatchResultStatus, number> = { eligible: 0, needs_info: 1, ineligible: 2, error: 3 };

function earlierOf(h: StoredRow) {
  return {
    runId: h.result.runId,
    runKind: h.runKind,
    runAsOf: h.runAsOf,
    policyVersionId: h.result.policyVersionId,
    policyPublishedAt: h.publishedAt,
    status: h.result.status,
    eligible: h.result.eligible,
    summary: h.result.summary,
    bestConfirmed: h.result.bestConfirmed,
    pendingBetter: h.result.pendingBetter,
    fitScore: h.result.fitScore,
    provisional: h.result.provisional,
    createdAt: h.result.createdAt,
  };
}

/** One card per lender, newest finished result first, with its earlier results; ranked for display. */
export function lenderCards(stored: Stored) {
  const historyByLender = new Map<string, StoredRow[]>();
  for (const h of stored.history) {
    historyByLender.set(h.result.lenderId, [...(historyByLender.get(h.result.lenderId) ?? []), h]);
  }
  return stored.latest
    .map((row) => {
      const earlier = (historyByLender.get(row.result.lenderId) ?? []).map(earlierOf);
      return {
        ...row.result,
        lenderName: row.lenderName,
        lenderSlug: row.lenderSlug,
        runKind: row.runKind,
        runAsOf: row.runAsOf,
        policyPublishedAt: row.publishedAt,
        updatedAfterPolicyChange: row.runKind === 'recheck' && !row.result.carriedFromVersionId && earlier.length > 0,
        earlierResults: earlier,
      };
    })
    .sort(
      (a, b) =>
        STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.fitScore - a.fitScore || a.lenderName.localeCompare(b.lenderName),
    );
}

export type LenderCard = ReturnType<typeof lenderCards>[number];

/** The cards as matcher output, for ranking the next questions; failed checks are left out. */
export function toLenderMatches(cards: readonly LenderCard[]): LenderMatch[] {
  return cards
    .filter((r): r is LenderCard & { status: 'eligible' | 'needs_info' | 'ineligible' } => r.status !== 'error')
    .map((r) => ({
      lenderId: r.lenderId,
      lenderName: r.lenderName,
      policyVersionId: r.policyVersionId,
      status: r.status,
      eligible: r.eligible,
      summary: r.summary,
      bestConfirmed: r.bestConfirmed,
      pendingBetter: r.pendingBetter,
      fitScore: r.fitScore,
      provisional: r.provisional,
      criteria: r.criteria,
      missingFields: r.missingFields,
      alsoAsks: r.alsoAsks,
      alsoNoted: r.alsoNoted,
    }));
}

/**
 * Lenders whose published policy the question ranking needs: only an eligible lender with a better
 * pending program, to weigh the move between its tiers. Everyone else ranks from the stored result.
 */
export function lendersNeedingPolicy(matches: readonly LenderMatch[]): string[] {
  return matches.filter((m) => m.status === 'eligible' && m.pendingBetter && m.bestConfirmed).map((m) => m.lenderId);
}
