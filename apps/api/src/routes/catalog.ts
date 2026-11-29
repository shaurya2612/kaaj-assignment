/** The field catalog and the industry and equipment taxonomies, for the review screen's pickers. */
import { checkFieldCatalog, FieldDefinition, rankFieldImpact } from '@lender-match/core';
import { createCatalogRepo, loadMatchingCatalog, loadPublishedPolicies } from '@lender-match/db';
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
        summary: 'Active applicant questions, optionally filtered by scope/tier and ranked by published lender impact',
        querystring: z.object({
          scope: z.enum(['profile', 'deal']).optional(),
          tier: z.enum(['core', 'extended']).optional(),
          ranked: z.enum(['true', 'false']).optional(),
        }),
        response: { 200: z.array(Json), ...errors(422) },
      },
    },
    async (request) => {
      const fields = await catalog.listFormFields({ scope: request.query.scope, tier: request.query.tier });
      if (request.query.ranked !== 'true') return fields;
      const [published, matching] = await Promise.all([loadPublishedPolicies(deps.db), loadMatchingCatalog(deps.db)]);
      const impact = new Map(
        rankFieldImpact(
          published.map((p) => p.fieldImpact ?? {}),
          matching.catalog,
        ).map((r) => [r.field, r]),
      );
      return fields
        .map((f) => {
          const r = impact.get(f.key);
          return { ...f, impactScore: r?.score ?? 0, lendersChecked: r?.lenders ?? 0, hardRules: r?.hardRules ?? 0 };
        })
        .sort((a, b) => b.impactScore - a.impactScore || b.hardRules - a.hardRules || a.key.localeCompare(b.key));
    },
  );

  app.get(
    '/taxonomy',
    { schema: { tags: ['catalog'], summary: 'Industry and equipment codes with their parents', response: { 200: Json } } },
    async () => catalog.taxonomy(),
  );
};
