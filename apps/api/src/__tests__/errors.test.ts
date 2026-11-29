import { ConflictError, InvalidError, NotFoundError } from '@lender-match/db';
import { InvalidPdfError } from '@lender-match/ingestion';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { mapError, ModelUnavailableError, ValidationError } from '../errors';

describe('mapError', () => {
  it('maps each known error to its status and code (D-050)', () => {
    expect(mapError(new NotFoundError('rule', 'x'))).toEqual({ status: 404, code: 'not_found', message: 'rule x not found' });
    expect(mapError(new ConflictError('not_draft', 'published'))).toEqual({ status: 409, code: 'not_draft', message: 'published' });
    expect(mapError(new InvalidError('bad program'))).toMatchObject({ status: 422, code: 'invalid' });
    expect(mapError(new InvalidPdfError('nope'))).toMatchObject({ status: 422, code: 'invalid_pdf' });
    expect(mapError(new ModelUnavailableError())).toMatchObject({ status: 503, code: 'model_unavailable' });
    expect(mapError(Object.assign(new Error('too big'), { statusCode: 413, code: 'FST_REQ_FILE_TOO_LARGE' }))).toEqual({ status: 413, code: 'fst_req_file_too_large', message: 'too big' });
  });

  it('hides unexpected errors behind a 500', () => {
    expect(mapError(new Error('connection refused at 10.0.0.1'))).toEqual({ status: 500, code: 'internal', message: 'something went wrong' });
  });
});

describe('ValidationError', () => {
  it('lists each Zod issue with its path under the given prefix', () => {
    const result = z.object({ value: z.number() }).safeParse({ value: 'x' });
    const err = ValidationError.fromZod(result.error!, 'body.rule');
    expect(mapError(err)).toEqual({ status: 422, code: 'validation_failed', message: 'the request is not valid', fields: [{ path: 'body.rule.value', message: expect.any(String) }] });
  });
});
