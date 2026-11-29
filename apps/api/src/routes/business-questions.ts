/** The business page's questions worth answering, and saving them with scoped re-checks (D-094). */
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { ApiDeps } from '../deps';
import { errors, IdParams, Json } from '../schemas';
import { saveBusinessAnswers } from '../services/business-answers';
import { businessQuestions } from '../services/business-questions';

const AnswersBody = z.object({ answers: z.record(z.string(), z.unknown()) });

export const businessQuestionRoutes = (deps: ApiDeps): FastifyPluginAsyncZod => async (app) => {
  app.get(
    '/businesses/:id/questions',
    { schema: { tags: ['businesses'], summary: 'Profile questions that could change a lender’s answer on any open loan request, most useful first', params: IdParams, response: { 200: Json, ...errors(404) } } },
    async (request) => businessQuestions(deps.db, request.params.id),
  );

  app.post(
    '/businesses/:id/answers',
    { schema: { tags: ['businesses'], summary: 'Save profile answers and re-check only the affected lenders on each open loan request', params: IdParams, body: AnswersBody, response: { 200: Json, ...errors(404, 422) } } },
    async (request) => saveBusinessAnswers(deps.db, deps.triggerUnderwrite, request.params.id, request.body.answers),
  );
};
