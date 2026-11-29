/**
 * Edit a draft's rules (D-050). A PATCH merges into the rule and validates the result. Changing the
 * content re-runs the checks and marks it `edited`; sending only `reviewStatus` approves or rejects it
 * as it is. Published and archived versions answer 409.
 */
import { stableJson, type Rule } from '@lender-match/core';
import { addRule, deleteRule, updateRule, versionOfRule } from '@lender-match/db';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { ApiDeps } from '../deps';
import { errors, IdParams, Json, LooseBody, NoContent } from '../schemas';
import { checkedRule, parseRule, versionView } from '../services/checked-rule';

/** Everything that decides what the rule does, as opposed to how it was reviewed. */
const content = ({ reviewStatus: _r, flags: _f, confidence: _c, ...rest }: Rule) => stableJson(rest);

export const ruleRoutes = (deps: ApiDeps): FastifyPluginAsyncZod => async (app) => {
  app.post(
    '/versions/:id/rules',
    { schema: { tags: ['rules'], summary: 'Add a rule to a draft', params: IdParams, body: LooseBody, response: { 201: Json, ...errors(404, 409, 422) } } },
    async (request, reply) => {
      const view = await versionView(deps, request.params.id);
      const rule = await checkedRule(deps, view, parseRule({ reviewStatus: 'edited', ...request.body }), null);
      const id = await addRule(deps.db, view.id, rule);
      return reply.status(201).send({ id, ...rule });
    },
  );

  app.patch(
    '/rules/:id',
    {
      schema: {
        tags: ['rules'],
        summary: 'Change a rule, or approve or reject it with { reviewStatus }',
        params: IdParams,
        body: LooseBody,
        response: { 200: Json, ...errors(404, 409, 422) },
      },
    },
    async (request) => {
      const view = await versionView(deps, await versionOfRule(deps.db, request.params.id));
      const { id: _id, ...existing } = view.rules.find((r) => r.id === request.params.id)!;
      let rule = parseRule({ ...existing, ...request.body });
      if (content(rule) !== content(existing as Rule)) {
        rule = await checkedRule(deps, view, { ...rule, reviewStatus: request.body.reviewStatus ? rule.reviewStatus : 'edited' }, request.params.id);
      }
      await updateRule(deps.db, request.params.id, rule);
      return { id: request.params.id, ...rule };
    },
  );

  app.delete(
    '/rules/:id',
    { schema: { tags: ['rules'], summary: 'Delete a rule from a draft', params: IdParams, response: { 204: NoContent, ...errors(404, 409) } } },
    async (request, reply) => {
      await deleteRule(deps.db, request.params.id);
      return reply.status(204).send(null);
    },
  );
};
