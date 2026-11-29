import { describe, expect, it } from 'vitest';
import { computeFitScore, programPositionScore } from '../fit-score';
import type { CriterionResult } from '../types';

const criterion = (overrides: Partial<CriterionResult>): CriterionResult => ({
  program: null,
  field: 'guarantor.fico',
  operator: 'min',
  severity: 'hard',
  outcome: 'pass',
  message: 'ok',
  headroom: null,
  missingFields: [],
  source: null,
  ...overrides,
});

describe('computeFitScore', () => {
  it('scales multi-program ranks cleanly from 1.0 (best) to 0.0 (worst)', () => {
    expect(programPositionScore(1, [1, 2, 3])).toBeCloseTo(1);
    expect(programPositionScore(2, [1, 2, 3])).toBeCloseTo(0.5);
    expect(programPositionScore(3, [1, 2, 3])).toBeCloseTo(0);
    expect(programPositionScore(1, [1, 2])).toBeCloseTo(1);
    expect(programPositionScore(2, [1, 2])).toBeCloseTo(0);
  });

  it('weights 50% average headroom, 30% program position, and 20% soft rules for multi-rank lenders', () => {
    const score = computeFitScore({
      rank: 2,
      distinctRanks: [1, 2, 3],
      criteria: [
        criterion({ headroom: 0.8 }),
        criterion({ headroom: 0.4 }),
        criterion({ severity: 'soft', outcome: 'pass', operator: 'in', headroom: null }),
        criterion({ severity: 'soft', outcome: 'fail', operator: 'in', headroom: null }),
      ],
    });
    // 50 * 0.6 + 30 * 0.5 + 20 * 0.5 = 30 + 15 + 10 = 55
    expect(score).toBe(55);
  });

  it('redistributes program-position weight for single-program lenders so strong deals exceed 85', () => {
    // ((50 * 1 + 20 * 1) / 70) * 100 = 100
    expect(computeFitScore({ rank: 1, distinctRanks: [1], criteria: [criterion({ headroom: 1 })] })).toBe(100);
    // ((50 * 0.8 + 20 * 1) / 70) * 100 = 85.71 -> 86 (> 85)
    expect(computeFitScore({ rank: 1, distinctRanks: [1], criteria: [criterion({ headroom: 0.8 })] })).toBe(86);
    // ((50 * 1 + 20 * 0) / 70) * 100 = 71.43 -> 71
    expect(
      computeFitScore({
        rank: 1,
        distinctRanks: [1],
        criteria: [criterion({ headroom: 1 }), criterion({ severity: 'soft', outcome: 'unknown', headroom: null })],
      }),
    ).toBe(71);
  });
});
