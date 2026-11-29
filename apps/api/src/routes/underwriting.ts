/** Underwriting submission, run progress, ranked results, per-lender questions, and follow-up answers. */
import { deriveFeatures, lenderFollowUps } from '@lender-match/core';
import {
  createApplicationRepo,
  createRunRepo,
  loadMatchingCatalog,
  loadPublishedPolicies,
  markApplicationSubmitted,
  NotFoundError,
} from '@lender-match/db';
import { refuseWhileRunning, startUnderwriting } from '@lender-match/workflows';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { ApiDeps } from '../deps';
import { errors, IdParams, Json } from '../schemas';
import { buildApplicationResults } from '../services/application-results';
import { faultOptions } from '../services/fault-options';
import { saveFollowUpAnswers } from '../services/follow-up-answers';

const SubmitBody = z
  .object({
    failOnceLender: z.string().trim().min(1).optional(),
    alwaysFailLender: z.string().trim().min(1).optional(),
  })
  .nullish();

const FollowUpAnswersBody = z.object({ answers: z.record(z.string(), z.unknown()) });
const AppLenderParams = z.object({ id: z.uuid(), lenderId: z.uuid() });

export const underwritingRoutes = (deps: ApiDeps): FastifyPluginAsyncZod => async (app) => {
  const runs = createRunRepo(deps.db);
  const applications = createApplicationRepo(deps.db);
  const startDeps = {
    runs,
    markSubmitted: (id: string) => markApplicationSubmitted(deps.db, id),
    trigger: deps.triggerUnderwrite,
  };

  app.post(
    '/applications/:id/submit',
    {
      schema: {
        tags: ['underwriting'],
        summary: 'Start underwriting against every published lender (returns 202 with runId); cancels a check in progress',
        params: IdParams,
        body: SubmitBody,
        response: { 202: z.object({ runId: z.uuid(), hatchetRunId: z.string() }), ...errors(404, 409, 422) },
      },
    },
    async (request, reply) => {
      const started = await startUnderwriting(startDeps, {
        applicationId: request.params.id,
        kind: 'submit',
        ...faultOptions(request.body, deps.faultInjection ?? false),
      });
      return reply.status(202).send(started);
    },
  );

  app.get(
    '/runs/:id',
    { schema: { tags: ['underwriting'], summary: 'Underwriting run status and lender progress', params: IdParams, response: { 200: Json, ...errors(404) } } },
    async (request) => {
      const run = await runs.get(request.params.id);
      if (!run) throw new NotFoundError('run', request.params.id);
      return run;
    },
  );

  app.get(
    '/applications/:id/results',
    { schema: { tags: ['underwriting'], summary: 'Latest ranked results per lender, history, and ranked next questions', params: IdParams, response: { 200: Json, ...errors(404) } } },
    async (request) => buildApplicationResults(deps.db, request.params.id),
  );

  app.get(
    '/applications/:id/lenders/:lenderId/questions',
    { schema: { tags: ['underwriting'], summary: 'Per-lender follow-up questions ordered by tier impact (D-015)', params: AppLenderParams, response: { 200: Json, ...errors(404) } } },
    async (request) => {
      const [record, matching, [policyRecord]] = await Promise.all([
        applications.get(request.params.id),
        loadMatchingCatalog(deps.db),
        loadPublishedPolicies(deps.db, [request.params.lenderId]),
      ]);
      if (!policyRecord) throw new NotFoundError('lender', request.params.lenderId);
      const features = deriveFeatures(record.answers, new Date(), matching.taxonomy);
      const fieldByKey = new Map(matching.catalog.map((f) => [f.key, f]));
      const questions = lenderFollowUps({ policy: policyRecord.policy, features, catalog: matching.catalog, taxonomy: matching.taxonomy }).map(
        (q) => ({ ...q, definition: fieldByKey.get(q.field) ?? null }),
      );
      return { lenderId: policyRecord.lenderId, lenderName: policyRecord.lenderName, questions };
    },
  );

  app.post(
    '/applications/:id/answers',
    { schema: { tags: ['underwriting'], summary: 'Save follow-up profile/deal answers and re-check only affected lenders', params: IdParams, body: FollowUpAnswersBody, response: { 200: Json, 202: Json, ...errors(404, 409, 422) } } },
    async (request, reply) => {
      // Refuse before saving, so answers are never stored without the check they should start (D-086).
      await refuseWhileRunning(startDeps, request.params.id);
      const { record, savedKeys, affectedLenderIds } = await saveFollowUpAnswers(deps.db, request.params.id, request.body.answers);
      if (record.status === 'submitted' && affectedLenderIds.length) {
        const started = await startUnderwriting(startDeps, { applicationId: record.id, kind: 'follow_up', lenderIds: affectedLenderIds });
        return reply.status(202).send({ savedKeys, affectedLenderIds, ...started });
      }
      return { savedKeys, affectedLenderIds, runId: null, hatchetRunId: null };
    },
  );
};
