/** Businesses managed by an operator and their reusable profile answers. */
import { createBusinessRepo } from '@lender-match/db';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { ApiDeps } from '../deps';
import { errors, IdParams, Json } from '../schemas';
import { validateAnswers } from '../services/validate-answers';

const NewBusiness = z.object({
  name: z.string().trim().min(1),
  answers: z.record(z.string(), z.unknown()).default({}),
});

const PatchBusiness = z.object({
  name: z.string().trim().min(1).optional(),
  answers: z.record(z.string(), z.unknown()).optional(),
});

export const businessRoutes = (deps: ApiDeps): FastifyPluginAsyncZod => async (app) => {
  const businesses = createBusinessRepo(deps.db);

  app.get(
    '/businesses',
    { schema: { tags: ['businesses'], summary: 'List businesses with state, industry, and latest loan request', response: { 200: z.array(Json) } } },
    async () => businesses.list(),
  );

  app.post(
    '/businesses',
    { schema: { tags: ['businesses'], summary: 'Create a business and save its profile answers', body: NewBusiness, response: { 201: Json, ...errors(422) } } },
    async (request, reply) => {
      const { name, answers } = request.body;
      const { set } = await validateAnswers(deps.db, answers, 'profile');
      return reply.status(201).send(await businesses.create({ name, answers: set }));
    },
  );

  app.get(
    '/businesses/:id',
    { schema: { tags: ['businesses'], summary: 'One business with grouped answers, typed models, and loan requests', params: IdParams, response: { 200: Json, ...errors(404) } } },
    async (request) => businesses.get(request.params.id),
  );

  app.patch(
    '/businesses/:id',
    { schema: { tags: ['businesses'], summary: 'Update a business name or profile answers', params: IdParams, body: PatchBusiness, response: { 200: Json, ...errors(404, 422) } } },
    async (request) => {
      const { name, answers } = request.body;
      const checked = answers ? await validateAnswers(deps.db, answers, 'profile') : { set: undefined, clear: undefined };
      return businesses.update(request.params.id, { name, set: checked.set, clear: checked.clear });
    },
  );
};
