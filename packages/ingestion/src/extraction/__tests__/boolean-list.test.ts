import { describe, expect, it } from 'vitest';
import { booleanListRule } from '../boolean-list';

const rule = (operator: string, value: unknown[], codes: string[] = []) => ({
  operator,
  field: 'loan.is_sale_leaseback',
  value,
  terms: [{ term: 'Sale-Leasebacks', codes, confidence: 96 }],
  severity: 'hard',
});

describe('booleanListRule', () => {
  it('rewrites a yes/no list as the yes/no check it means (D-064)', () => {
    expect(booleanListRule(rule('not_in', [1]))).toEqual({ operator: 'is_false', field: 'loan.is_sale_leaseback', severity: 'hard' });
    expect(booleanListRule(rule('in', [true])).operator).toBe('is_true');
    expect(booleanListRule(rule('not_in', [false])).operator).toBe('is_true');
    expect(booleanListRule(rule('in', [0])).operator).toBe('is_false');
  });

  it('leaves real code lists and other rules alone', () => {
    const codes = rule('not_in', ['cannabis'], ['cannabis']);
    expect(booleanListRule(codes)).toBe(codes);
    const mapped = rule('in', [1], ['x']);
    expect(booleanListRule(mapped)).toBe(mapped);
    const two = rule('in', [1, 0]);
    expect(booleanListRule(two)).toBe(two);
    const min = { operator: 'min', field: 'guarantor.fico', value: 700 };
    expect(booleanListRule(min)).toBe(min);
  });
});
