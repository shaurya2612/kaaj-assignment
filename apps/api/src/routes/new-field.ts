/**
 * Adding a new question (D-039, D-055, D-056), checked before it's saved: for a sentence from the
 * policy (`/unmapped/:id/new-field`), or for a rule the reviewer adds without one
 * (`/versions/:id/new-field`, judged against their note on where the rule comes from, D-059).
 * Answers 201 `{ field, review }` when saved, or 200 `{ field: null, review }` when refused.
 */
import { ConflictError, loadVersion, versionOfClause } from '@lender-match/db';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { ApiDeps } from '../deps';
import { errors, IdParams, Json } from '../schemas';
import { addQuestion } from '../services/add-question';

const Body = z.object({ field: z.record(z.string(), z.unknown()), useAnyway: z.boolean().default(false) });
const DraftBody = Body.extend({ reviewerSource: z.string().trim().min(1, 'say where the rule comes from') });
const response = { 200: Json, 201: Json, ...errors(404, 409, 422) };

export const newFieldRoutes = (deps: ApiDeps): FastifyPluginAsyncZod => async (app) => {
  app.post(
    '/unmapped/:id/new-field',
    { schema: { tags: ['unmapped'], summary: 'Check a new question for a clause and save it if it passes', params: IdParams, body: Body, response } },
    async (request, reply) => {
      const view = await loadVersion(deps.db, await versionOfClause(deps.db, request.params.id));
      const clause = view.unmapped.find((c) => c.id === request.params.id)!;
      if (clause.resolution) throw new ConflictError('already_resolved', `this clause was already resolved as ${clause.resolution}`);
      const out = await addQuestion(deps, view, { sentence: clause.source.quote, reason: clause.reason ?? null }, request.body, request.log);
      return reply.status(out.created ? 201 : 200).send(out.body);
    },
  );

  app.post(
    '/versions/:id/new-field',
    {
      schema: { tags: ['versions'], summary: 'Check a new question for a rule added without a PDF sentence, and save it if it passes', params: IdParams, body: DraftBody, response },
    },
    async (request, reply) => {
      const view = await loadVersion(deps.db, request.params.id);
      const purpose = { sentence: request.body.reviewerSource, reason: 'The reviewer is adding this rule themselves; this is their note on where it comes from.' };
      const out = await addQuestion(deps, view, purpose, request.body, request.log);
      return reply.status(out.created ? 201 : 200).send(out.body);
    },
  );
};
