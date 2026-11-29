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
  it('gives 0.5 program position to single-program lenders and scales multi-program ranks', () => {
    expect(programPositionScore(1, [1])).toBe(0.5);
    expect(programPositionScore(1, [1, 2, 3])).toBeCloseTo(1);
    expect(programPositionScore(2, [1, 2, 3])).toBeCloseTo(2 / 3);
    expect(programPositionScore(3, [1, 2, 3])).toBeCloseTo(1 / 3);
  });

  it('weights 50% average headroom, 30% program position, and 20% soft rules', () => {
    const score = computeFitScore({
      rank: 1,
      distinctRanks: [1, 2, 3],
      criteria: [
        criterion({ headroom: 0.8 }),
        criterion({ headroom: 0.4 }),
        criterion({ severity: 'soft', outcome: 'pass', operator: 'in', headroom: null }),
        criterion({ severity: 'soft', outcome: 'fail', operator: 'in', headroom: null }),
      ],
    });
    // 50 * 0.6 + 30 * 1 + 20 * 0.5 = 30 + 30 + 10 = 70
    expect(score).toBe(70);
  });

  it('treats missing soft rules as full soft score only when none apply, otherwise penalizes', () => {
    expect(computeFitScore({ rank: 1, distinctRanks: [1], criteria: [criterion({ headroom: 1 })] })).toBe(85);
    expect(
      computeFitScore({
        rank: 1,
        distinctRanks: [1],
        criteria: [criterion({ headroom: 1 }), criterion({ severity: 'soft', outcome: 'unknown', headroom: null })],
      }),
    ).toBe(65);
  });
});
