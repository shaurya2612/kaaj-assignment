import { describe, expect, it } from 'vitest';
import { decodeHalfVector, encodeHalfVector, fromHalf, toHalf } from '../half-float';

describe('toHalf / fromHalf', () => {
  it('round-trips exactly representable values', () => {
    for (const v of [0, 1, -1, 0.5, -2.25, 65504, 2 ** -14, 2 ** -24]) expect(fromHalf(toHalf(v))).toBe(v);
  });

  it('keeps embedding-sized values within half precision (about 3 decimal digits)', () => {
    for (const v of [0.0123, -0.0456, 0.333, 0.0009]) expect(Math.abs(fromHalf(toHalf(v)) - v)).toBeLessThan(Math.abs(v) * 1e-3 + 1e-7);
  });

  it('handles overflow, infinities and NaN', () => {
    expect(fromHalf(toHalf(1e6))).toBe(Infinity);
    expect(fromHalf(toHalf(-Infinity))).toBe(-Infinity);
    expect(fromHalf(toHalf(NaN))).toBeNaN();
  });
});

describe('encodeHalfVector / decodeHalfVector', () => {
  it('round-trips a vector through base64 at two bytes per value', () => {
    const v = [0.0123, -0.5, 0.25, 0];
    const encoded = encodeHalfVector(v);
    expect(Buffer.from(encoded, 'base64')).toHaveLength(8);
    decodeHalfVector(encoded).forEach((x, i) => expect(x).toBeCloseTo(v[i]!, 3));
  });
});
