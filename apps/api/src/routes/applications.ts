/** Loan applications CRUD and withdrawal. */
import { createApplicationRepo } from '@lender-match/db';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { ApiDeps } from '../deps';
import { errors, IdParams, Json, NoContent } from '../schemas';
import { validateAnswers } from '../services/validate-answers';

const NewApplication = z.object({
  answers: z.record(z.string(), z.unknown()).default({}),
});

const PatchApplication = z.object({
  answers: z.record(z.string(), z.unknown()),
});

export const applicationRoutes = (deps: ApiDeps): FastifyPluginAsyncZod => async (app) => {
  const applications = createApplicationRepo(deps.db);

  app.post(
    '/businesses/:id/applications',
    { schema: { tags: ['applications'], summary: 'Create a draft loan request for a business', params: IdParams, body: NewApplication, response: { 201: Json, ...errors(404, 422) } } },
    async (request, reply) => {
      const { set } = await validateAnswers(deps.db, request.body.answers, 'deal');
      return reply.status(201).send(await applications.create(request.params.id, { set }));
    },
  );

  app.get(
    '/applications',
    {
      schema: {
        tags: ['applications'],
        summary: 'List loan requests, optionally filtered by businessId',
        querystring: z.object({ businessId: z.uuid().optional() }),
        response: { 200: z.array(Json), ...errors(422) },
      },
    },
    async (request) => applications.list(request.query.businessId),
  );

  app.get(
    '/applications/:id',
    { schema: { tags: ['applications'], summary: 'One loan request with merged profile + deal answers', params: IdParams, response: { 200: Json, ...errors(404) } } },
    async (request) => applications.get(request.params.id),
  );

  app.patch(
    '/applications/:id',
    { schema: { tags: ['applications'], summary: 'Update deal answers on a loan request', params: IdParams, body: PatchApplication, response: { 200: Json, ...errors(404, 409, 422) } } },
    async (request) => {
      const { set, clear } = await validateAnswers(deps.db, request.body.answers, 'deal');
      return applications.update(request.params.id, { set, clear });
    },
  );

  app.delete(
    '/applications/:id',
    { schema: { tags: ['applications'], summary: 'Delete a draft loan request (409 otherwise)', params: IdParams, response: { 204: NoContent, ...errors(404, 409) } } },
    async (request, reply) => {
      await applications.remove(request.params.id);
      return reply.status(204).send(null);
    },
  );

  app.post(
    '/applications/:id/withdraw',
    { schema: { tags: ['applications'], summary: 'Withdraw a loan request so policy updates no longer re-check it', params: IdParams, response: { 200: Json, ...errors(404) } } },
    async (request) => applications.withdraw(request.params.id),
  );
};
