/**
 * One error shape for every response (D-050): `{ error: { code, message, fields? } }`. Validation
 * problems are 422 with one entry per field, missing things 404, state conflicts (editing a published
 * version, publishing with open clauses) 409, a model call without an OpenAI key 503, and anything
 * unexpected 500 without internal details.
 */
import { ConflictError, InvalidError, NotFoundError } from '@lender-match/db';
import { DocumentLenderConflictError, InvalidPdfError } from '@lender-match/ingestion';
import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { hasZodFastifySchemaValidationErrors } from 'fastify-type-provider-zod';
import { z } from 'zod';

export const ErrorBody = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    fields: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
  }),
});
export type FieldProblem = { path: string; message: string };

/** A body that parsed as JSON but isn't a valid rule, program, field…: thrown by route handlers. */
export class ValidationError extends Error {
  override name = 'ValidationError';
  constructor(readonly fields: FieldProblem[]) {
    super('the request is not valid');
  }
  static fromZod(error: z.ZodError, prefix = 'body'): ValidationError {
    return new ValidationError(error.issues.map((i) => ({ path: [prefix, ...i.path].join('.'), message: i.message })));
  }
}

/** A request needs the model, but this server has no OPENAI_API_KEY (D-072). */
export class ModelUnavailableError extends Error {
  override name = 'ModelUnavailableError';
  constructor() {
    super('this needs OPENAI_API_KEY, which this server does not have');
  }
}

type Mapped = { status: number; code: string; message: string; fields?: FieldProblem[] };

export function mapError(err: unknown): Mapped {
  if (hasZodFastifySchemaValidationErrors(err)) {
    const where = (err as { validationContext?: string }).validationContext ?? 'body';
    const fields = err.validation.map((v) => ({ path: `${where}${v.instancePath.replace(/\//g, '.')}`, message: v.message ?? 'invalid' }));
    return { status: 422, code: 'validation_failed', message: 'the request is not valid', fields };
  }
  if (err instanceof ValidationError) return { status: 422, code: 'validation_failed', message: err.message, fields: err.fields };
  if (err instanceof NotFoundError) return { status: 404, code: 'not_found', message: err.message };
  if (err instanceof ConflictError) return { status: 409, code: err.code, message: err.message };
  if (err instanceof InvalidError) return { status: 422, code: 'invalid', message: err.message };
  if (err instanceof DocumentLenderConflictError) return { status: 409, code: 'lender_mismatch', message: err.message };
  if (err instanceof ModelUnavailableError) return { status: 503, code: 'model_unavailable', message: err.message };
  if (err instanceof InvalidPdfError) return { status: 422, code: 'invalid_pdf', message: err.message };
  const status = (err as FastifyError).statusCode;
  if (status && status >= 400 && status < 500) {
    return { status, code: ((err as FastifyError).code ?? 'bad_request').toLowerCase(), message: (err as Error).message };
  }
  return { status: 500, code: 'internal', message: 'something went wrong' };
}

export function errorHandler(err: unknown, request: FastifyRequest, reply: FastifyReply) {
  const { status, ...error } = mapError(err);
  if (status >= 500) request.log.error(err);
  return reply.status(status).send({ error });
}

export const notFoundHandler = (request: FastifyRequest, reply: FastifyReply) =>
  reply.status(404).send({ error: { code: 'not_found', message: `no route for ${request.method} ${request.url}` } });
