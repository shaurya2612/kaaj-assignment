import { describe, expect, it } from 'vitest';
import { INPUT_TYPES, INPUT_VALUE_TYPE, OPERATOR_SEVERITY, OPERATORS, SEVERITIES, WHEN_MISSING } from '../enums';

describe('enums', () => {
  it('pairs only real operators with real severities, and each non-check severity with one operator', () => {
    for (const [operator, severity] of Object.entries(OPERATOR_SEVERITY)) {
      expect(OPERATORS).toContain(operator);
      expect(SEVERITIES).toContain(severity);
    }
    const paired = Object.values(OPERATOR_SEVERITY);
    expect(new Set(paired).size).toBe(paired.length);
    // The only severities left for every other operator are the two check severities.
    expect(SEVERITIES.filter((s) => !paired.includes(s))).toEqual(['hard', 'soft']);
  });

  it('gives every input type a value type', () => {
    expect(Object.keys(INPUT_VALUE_TYPE).sort()).toEqual([...INPUT_TYPES].sort());
  });

  it('keeps the D-029 operator set and whenMissing outcomes', () => {
    expect(OPERATORS).not.toContain('ratio_min');
    expect(OPERATORS).not.toContain('min_or_none');
    expect(WHEN_MISSING).toEqual(['unknown', 'pass', 'fail']);
  });
});
