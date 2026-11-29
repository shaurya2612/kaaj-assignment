import { describe, expect, it } from 'vitest';
import { missingOutcome } from '../missing';

describe('missingOutcome', () => {
  it('returns unknown with missingFields by default, or pass/fail when configured', () => {
    expect(missingOutcome('unknown', ['credit.paynet'])).toEqual({
      outcome: 'unknown',
      headroom: null,
      missingFields: ['credit.paynet'],
      detail: undefined,
    });
    expect(missingOutcome('pass', ['guarantor.years_since_bankruptcy'])).toEqual({
      outcome: 'pass',
      headroom: null,
      detail: undefined,
    });
    expect(missingOutcome('fail', ['credit.paynet'])).toEqual({
      outcome: 'fail',
      headroom: null,
      detail: undefined,
    });
  });
});
