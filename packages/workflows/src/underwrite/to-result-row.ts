/** Maps pure matching outputs and child failures onto persisted `match_results` rows, plus batch chunking. */
import type { LenderMatch } from '@lender-match/core';
import type { NewMatchResultRow } from '@lender-match/db';

export const LENDER_ERROR_SUMMARY = "We couldn't check this lender right now. Try again.";

export function matchToResultRow(
  match: LenderMatch,
  carriedFromVersionId: string | null = null,
): NewMatchResultRow {
  return {
    lenderId: match.lenderId,
    policyVersionId: match.policyVersionId,
    status: match.status,
    eligible: match.eligible,
    summary: match.summary,
    bestProgramKey: match.bestConfirmed?.key ?? null,
    bestConfirmed: match.bestConfirmed,
    pendingProgramKey: match.pendingBetter?.key ?? null,
    pendingBetter: match.pendingBetter,
    fitScore: match.fitScore,
    provisional: match.provisional,
    criteria: match.criteria,
    missingFields: match.missingFields,
    alsoAsks: match.alsoAsks,
    alsoNoted: match.alsoNoted,
    carriedFromVersionId,
    error: null,
  };
}

export function errorResultRow(lenderId: string, policyVersionId: string, error: string): NewMatchResultRow {
  return {
    lenderId,
    policyVersionId,
    status: 'error',
    eligible: false,
    summary: LENDER_ERROR_SUMMARY,
    bestProgramKey: null,
    bestConfirmed: null,
    pendingProgramKey: null,
    pendingBetter: null,
    fitScore: 0,
    provisional: false,
    criteria: [],
    missingFields: [],
    alsoAsks: [],
    alsoNoted: [],
    carriedFromVersionId: null,
    error,
  };
}

/** Splits `items` into consecutive chunks of `size` (minimum 1). */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  const n = Math.max(1, Math.floor(size) || 1);
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += n) out.push(items.slice(i, i + n));
  return out;
}
