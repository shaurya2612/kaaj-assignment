import { describe, expect, it } from 'vitest';
import { ConflictError, InvalidError, NotFoundError } from '../errors';

describe('NotFoundError', () => {
  it('names what wasn’t found', () => {
    const err = new NotFoundError('version', 'v1');
    expect([err.name, err.entity, err.message]).toEqual(['NotFoundError', 'version', 'version v1 not found']);
  });
});

describe('ConflictError', () => {
  it('carries the code the API answers with', () => {
    expect(new ConflictError('not_draft', 'version 2 is published')).toMatchObject({ name: 'ConflictError', code: 'not_draft', message: 'version 2 is published' });
  });
});

describe('InvalidError', () => {
  it('is its own kind of error', () => {
    expect(new InvalidError('bad').name).toBe('InvalidError');
  });
});
