import { ALLOWED_JSONLOGIC_OPS } from '@lender-match/core';
import { Ajv } from 'ajv';
import { describe, expect, it } from 'vitest';
import { jsonLogicDef } from '../jsonlogic-schema';

const validate = new Ajv({ strict: false }).compile({ $ref: '#/$defs/logic', $defs: { logic: jsonLogicDef() } });

describe('jsonLogicDef', () => {
  it('has one option per allow-listed operator, plus plain values, lists and var', () => {
    expect((jsonLogicDef().anyOf as unknown[]).length).toBe(ALLOWED_JSONLOGIC_OPS.size - 1 + 6);
  });

  it('accepts nested conditions built from allowed operators', () => {
    expect(validate({ and: [{ '==': [{ var: 'credit.paynet' }, null] }, { '>=': [{ var: 'business.years_in_business' }, 3] }] })).toBe(true);
    expect(validate({ in: [{ var: 'business.industry' }, ['restaurants']] })).toBe(true);
  });

  it('rejects operators outside the allow-list and objects with two operators', () => {
    expect(validate({ reduce: [[1], 0] })).toBe(false);
    expect(validate({ '==': [1, 1], '!=': [1, 2] })).toBe(false);
  });
});
