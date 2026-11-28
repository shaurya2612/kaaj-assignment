import { describe, expect, it } from 'vitest';
import { stableJson } from '../stable-json';

describe('stableJson', () => {
  it('gives the same string whatever the key order, at any depth', () => {
    expect(stableJson({ b: 1, a: { d: [1, { y: 2, x: 1 }], c: null } })).toBe(stableJson({ a: { c: null, d: [1, { x: 1, y: 2 }] }, b: 1 }));
    expect(stableJson({ b: 1, a: 2 })).toBe('{"a":2,"b":1}');
  });

  it('keeps array order, treats undefined as missing, and null as null', () => {
    expect(stableJson([2, 1])).not.toBe(stableJson([1, 2]));
    expect(stableJson({ a: 1, b: undefined })).toBe('{"a":1}');
    expect(stableJson(null)).toBe('null');
    expect(stableJson(undefined)).toBe('null');
  });
});
