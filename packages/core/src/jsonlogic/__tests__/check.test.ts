import { describe, expect, it } from 'vitest';
import { checkJsonLogic } from '../check';

describe('checkJsonLogic', () => {
  it('accepts allowed operators, including nested ones', () => {
    // Apex: comparable-credit rule applies to requests of $50K–$100K
    expect(checkJsonLogic({ '<=': [50000, { var: 'loan.amount' }, 100000] })).toEqual([]);
    expect(
      checkJsonLogic({
        and: [{ '==': [{ var: 'credit.paynet' }, null] }, { '>=': [{ var: 'guarantor.fico' }, 735] }],
      }),
    ).toEqual([]);
  });

  it('accepts plain values', () => {
    expect(checkJsonLogic(true)).toEqual([]);
    expect(checkJsonLogic(null)).toEqual([]);
  });

  it('rejects operators outside the allow-list, with the path', () => {
    const issues = checkJsonLogic({ and: [{ map: [[1, 2], { var: '' }] }] });
    expect(issues).toEqual([{ path: '$.and[0]', message: 'operator "map" is not allowed' }]);
  });

  it('rejects objects with more than one operator', () => {
    expect(checkJsonLogic({ '==': [1, 1], '!=': [1, 2] })[0]?.message).toMatch(/exactly one operator/);
  });

  it('rejects a var without a field name', () => {
    expect(checkJsonLogic({ var: '' })[0]?.message).toMatch(/must name a field/);
  });
});
