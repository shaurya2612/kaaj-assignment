/** The field catalog and the industry and equipment taxonomies, for the review screen's pickers. */
import { checkFieldCatalog, FieldDefinition } from '@lender-match/core';
import { createCatalogRepo } from '@lender-match/db';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { ApiDeps } from '../deps';
import { ValidationError } from '../errors';
import { errors, Json, LooseBody } from '../schemas';

export const catalogRoutes = (deps: ApiDeps): FastifyPluginAsyncZod => async (app) => {
  const catalog = createCatalogRepo(deps.db);

  app.get(
    '/field-definitions',
    {
      schema: {
        tags: ['catalog'],
        summary: "Every active field; with versionId, also that draft's provisional questions (D-056)",
        querystring: z.object({ versionId: z.uuid().optional() }),
        response: { 200: z.array(Json) },
      },
    },
    async (request) => catalog.listFields(request.query.versionId),
  );

  app.post(
    '/field-definitions',
    {
      schema: {
        tags: ['catalog'],
        summary: 'Add a field (key and label must be new; derived fields must name existing sources)',
        body: LooseBody,
        response: { 201: Json, ...errors(409, 422) },
      },
    },
    async (request, reply) => {
      const parsed = FieldDefinition.safeParse(request.body);
      if (!parsed.success) throw ValidationError.fromZod(parsed.error);
      const existing = await catalog.allFields();
      const problems = checkFieldCatalog([...existing, parsed.data]).filter((p) => p.includes(`"${parsed.data.key}"`));
      if (problems.length) throw new ValidationError(problems.map((message) => ({ path: 'body', message })));
      return reply.status(201).send(await catalog.createField(parsed.data));
    },
  );

  app.get(
    '/form-fields',
    {
      schema: {
        tags: ['catalog'],
        summary: 'Active applicant questions, optionally filtered by scope (profile|deal) and tier (core|extended)',
        querystring: z.object({
          scope: z.enum(['profile', 'deal']).optional(),
          tier: z.enum(['core', 'extended']).optional(),
        }),
        response: { 200: z.array(Json), ...errors(422) },
      },
    },
    async (request) => catalog.listFormFields(request.query),
  );

  app.get(
    '/taxonomy',
    { schema: { tags: ['catalog'], summary: 'Industry and equipment codes with their parents', response: { 200: Json } } },
    async () => catalog.taxonomy(),
  );
};
