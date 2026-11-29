/** Lenders and their versions. A lender is also created automatically from an extracted draft (D-049). */
import { createLenderRepo } from '@lender-match/db';
import { lenderSlug } from '@lender-match/ingestion';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { ApiDeps } from '../deps';
import { errors, IdParams, Json } from '../schemas';

const NewLender = z.object({
  name: z.string().trim().min(1),
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'kebab-case, e.g. "stearns-bank"').optional(),
  website: z.url().nullish(),
  notes: z.string().nullish(),
});

export const lenderRoutes = (deps: ApiDeps): FastifyPluginAsyncZod => async (app) => {
  const lenders = createLenderRepo(deps.db);

  app.get(
    '/lenders',
    { schema: { tags: ['lenders'], summary: 'Every lender with its published version and all versions', response: { 200: z.array(Json) } } },
    async () => lenders.list(),
  );

  app.post(
    '/lenders',
    { schema: { tags: ['lenders'], summary: 'Add a lender; the slug defaults to one made from the name', body: NewLender, response: { 201: Json, ...errors(409, 422) } } },
    async (request, reply) => {
      const { name, slug, website, notes } = request.body;
      return reply.status(201).send(await lenders.create({ name, slug: slug ?? lenderSlug(name), website: website ?? null, notes: notes ?? null }));
    },
  );

  app.get(
    '/lenders/:id/versions',
    { schema: { tags: ['lenders'], summary: "A lender's versions, newest first", params: IdParams, response: { 200: z.array(Json), ...errors(404) } } },
    async (request) => lenders.versions(request.params.id),
  );
};
