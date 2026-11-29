import { describe, expect, it } from 'vitest';
import { JsonLogic } from '../schema';

describe('JsonLogic', () => {
  it('accepts an expression that uses allowed operators', () => {
    const logic = { and: [{ '>=': [{ var: 'guarantor.fico' }, 700] }, { '==': [{ var: 'credit.paynet' }, null] }] };
    expect(JsonLogic.safeParse(logic).success).toBe(true);
  });

  it('rejects a disallowed operator and says where it is', () => {
    const result = JsonLogic.safeParse({ and: [{ map: [[1], { var: '' }] }] });
    expect(result.error?.issues[0]?.message).toBe('$.and[0]: operator "map" is not allowed');
  });
});
