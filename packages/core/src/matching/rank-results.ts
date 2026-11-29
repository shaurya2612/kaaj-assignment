/** Ranks lender match results when displaying them: never stored (D-009). */
import type { LenderMatch, MatchStatus } from './types';

const STATUS_ORDER: Record<MatchStatus, number> = {
  eligible: 0,
  needs_info: 1,
  ineligible: 2,
};

export function rankMatchResults(results: readonly LenderMatch[]): LenderMatch[] {
  return [...results].sort(
    (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      b.fitScore - a.fitScore ||
      a.lenderName.localeCompare(b.lenderName),
  );
}
