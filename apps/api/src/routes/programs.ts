/** Edit a draft's programs (D-020, D-050). A PATCH merges into the program and validates the result. */
import { Program } from '@lender-match/core';
import { addProgram, deleteProgram, loadVersion, updateProgram, versionOfProgram } from '@lender-match/db';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { ApiDeps } from '../deps';
import { ValidationError } from '../errors';
import { errors, IdParams, Json, LooseBody, NoContent } from '../schemas';

function parseProgram(body: unknown): Program {
  const parsed = Program.safeParse(body);
  if (!parsed.success) throw ValidationError.fromZod(parsed.error);
  return parsed.data;
}

export const programRoutes = (deps: ApiDeps): FastifyPluginAsyncZod => async (app) => {
  app.post(
    '/versions/:id/programs',
    { schema: { tags: ['programs'], summary: 'Add a program to a draft', params: IdParams, body: LooseBody, response: { 201: Json, ...errors(404, 409, 422) } } },
    async (request, reply) => {
      const program = parseProgram(request.body);
      const id = await addProgram(deps.db, request.params.id, program);
      return reply.status(201).send({ id, ...program });
    },
  );

  app.patch(
    '/programs/:id',
    { schema: { tags: ['programs'], summary: 'Change a program', params: IdParams, body: LooseBody, response: { 200: Json, ...errors(404, 409, 422) } } },
    async (request) => {
      const view = await loadVersion(deps.db, await versionOfProgram(deps.db, request.params.id));
      const { id: _id, ...existing } = view.programs.find((p) => p.id === request.params.id)!;
      const program = parseProgram({ ...existing, ...request.body });
      await updateProgram(deps.db, request.params.id, program);
      return { id: request.params.id, ...program };
    },
  );

  app.delete(
    '/programs/:id',
    {
      schema: {
        tags: ['programs'],
        summary: 'Delete a program that has no rules left (409 otherwise)',
        params: IdParams,
        response: { 204: NoContent, ...errors(404, 409) },
      },
    },
    async (request, reply) => {
      await deleteProgram(deps.db, request.params.id);
      return reply.status(204).send(null);
    },
  );
};
