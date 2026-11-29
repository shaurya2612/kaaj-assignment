import { describe, expect, it } from 'vitest';
import { nullable, obj, str } from '../json-schema';

describe('obj', () => {
  it('requires every property and allows no others', () => {
    expect(obj({ a: str(), b: nullable(str()) })).toEqual({
      type: 'object',
      properties: { a: { type: 'string' }, b: { anyOf: [{ type: 'string' }, { type: 'null' }] } },
      required: ['a', 'b'],
      additionalProperties: false,
    });
  });
});
