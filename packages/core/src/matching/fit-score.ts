/** Deterministic 0-100 policy fit score (D-079). */
import { FIT_WEIGHTS, HEADROOM_OPERATORS } from './fit-weights';
import { clamp01 } from './operators/headroom';
import type { CriterionResult } from './types';

/** Program-position subscore in [0, 1] for multi-rank lenders (best rank = 1, worst rank = 0). */
export function programPositionScore(rank: number, distinctRanks: readonly number[]): number {
  if (distinctRanks.length <= 1) return 1;
  const idx = distinctRanks.indexOf(rank);
  const pos = idx >= 0 ? idx : distinctRanks.length - 1;
  return clamp01(1 - pos / (distinctRanks.length - 1));
}

/**
 * Computes a 0-100 fit score from headroom on numeric checks (50%), program rank (30%),
 * and soft rules met (20%). Single-program / single-rank lenders redistribute the 30%
 * program-position weight proportionally across headroom and soft rules so they aren't capped at 85.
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

  const soft = input.criteria.filter((c) => c.severity === 'soft' && c.outcome !== 'not_applicable');
  const softScore = soft.length ? soft.filter((c) => c.outcome === 'pass').length / soft.length : 1;

  const total =
    input.distinctRanks.length <= 1
      ? ((FIT_WEIGHTS.headroom * avgHeadroom + FIT_WEIGHTS.softRules * softScore) /
          (FIT_WEIGHTS.headroom + FIT_WEIGHTS.softRules)) *
        100
      : FIT_WEIGHTS.headroom * avgHeadroom +
        FIT_WEIGHTS.programPosition * programPositionScore(input.rank, input.distinctRanks) +
        FIT_WEIGHTS.softRules * softScore;
  return Math.max(0, Math.min(100, Math.round(total)));
}
