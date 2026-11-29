/** Deterministic 0-100 policy fit score (D-079). */
import { FIT_WEIGHTS, HEADROOM_OPERATORS } from './fit-weights';
import { clamp01 } from './operators/headroom';
import type { CriterionResult } from './types';

/** Program-position subscore in [0, 1]. Single-program lenders score 0.5. */
export function programPositionScore(rank: number, distinctRanks: readonly number[]): number {
  if (distinctRanks.length <= 1) return 0.5;
  const idx = distinctRanks.indexOf(rank);
  const pos = idx >= 0 ? idx : distinctRanks.length - 1;
  return clamp01(1 - pos / distinctRanks.length);
}

/**
 * Computes a 0-100 fit score from headroom on numeric checks (50%), program rank (30%),
 * and soft rules met (20%).
 */
export function computeFitScore(input: {
  criteria: readonly CriterionResult[];
  rank: number;
  distinctRanks: readonly number[];
}): number {
  const headrooms = input.criteria
    .filter((c) => c.outcome === 'pass' && c.headroom !== null && HEADROOM_OPERATORS.has(c.operator as 'min'))
    .map((c) => c.headroom!);
  const avgHeadroom = headrooms.length ? headrooms.reduce((a, b) => a + b, 0) / headrooms.length : 0.5;

  const posScore = programPositionScore(input.rank, input.distinctRanks);

  const soft = input.criteria.filter((c) => c.severity === 'soft' && c.outcome !== 'not_applicable');
  const softScore = soft.length ? soft.filter((c) => c.outcome === 'pass').length / soft.length : 1;

  const total =
    FIT_WEIGHTS.headroom * avgHeadroom +
    FIT_WEIGHTS.programPosition * posScore +
    FIT_WEIGHTS.softRules * softScore;
  return Math.max(0, Math.min(100, Math.round(total)));
}
