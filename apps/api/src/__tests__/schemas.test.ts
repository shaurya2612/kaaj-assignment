import { describe, expect, it } from 'vitest';
import { errors, Json } from '../schemas';

describe('errors', () => {
  it('gives the error body schema for each status', () => {
    expect(Object.keys(errors(404, 409))).toEqual(['404', '409']);
  });
});

describe('Json', () => {
  it('passes any object through untouched', () => {
    expect(Json.parse({ a: 1, nested: { b: [2] } })).toEqual({ a: 1, nested: { b: [2] } });
  });
});
