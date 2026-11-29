/**
 * Edit a draft's rules (D-050). A PATCH merges into the rule and validates the result. Changing the
 * content re-runs the checks and marks it `edited`; sending only `reviewStatus` approves or rejects it
 * as it is. The first change keeps the rule as read, and changing it back clears that (D-054). A rule
 * added without a sentence from the PDF must say where it comes from (`reviewerSource`, D-059).
 * Published and archived versions answer 409.
 */
import { stableJson, type Rule } from '@lender-match/core';
import { addRule, deleteRule, updateRule, versionOfRule } from '@lender-match/db';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { ApiDeps } from '../deps';
import { errors, IdParams, Json, LooseBody, NoContent } from '../schemas';
import { checkedRule, parseRule, versionView } from '../services/checked-rule';
import { ValidationError } from '../errors';

/** Everything that decides what the rule does, as opposed to how it was reviewed. */
const content = ({ reviewStatus: _r, flags: _f, confidence: _c, ...rest }: Rule) => stableJson(rest);

export const ruleRoutes = (deps: ApiDeps): FastifyPluginAsyncZod => async (app) => {
  app.post(
    '/versions/:id/rules',
    { schema: { tags: ['rules'], summary: 'Add a rule to a draft', params: IdParams, body: LooseBody, response: { 201: Json, ...errors(404, 409, 422) } } },
    async (request, reply) => {
      const view = await versionView(deps, request.params.id);
      const { reviewerSource: raw, ...body } = request.body;
      const reviewerSource = typeof raw === 'string' && raw.trim() ? raw.trim() : null;
      const parsed = parseRule({ reviewStatus: 'edited', ...body });
      if (!parsed.source && !reviewerSource) {
        throw new ValidationError([{ path: 'body.reviewerSource', message: 'say where this rule comes from, or give its sentence from the policy' }]);
      }
      const rule = await checkedRule(deps, view, parsed, null, { reviewerSource });
      const id = await addRule(deps.db, view.id, rule, reviewerSource);
      return reply.status(201).send({ id, ...rule, reviewerSource });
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
      const { id: _id, original: stored, reviewerSource, ...existing } = view.rules.find((r) => r.id === request.params.id)!;
      let rule = parseRule({ ...existing, ...request.body });
      let original: Rule | null | undefined;
      if (content(rule) !== content(existing as Rule)) {
        rule = await checkedRule(deps, view, { ...rule, reviewStatus: request.body.reviewStatus ? rule.reviewStatus : 'edited' }, request.params.id);
        original = stored ?? (existing as Rule);
        if (content(rule) === content(original)) original = null; // changed back to what the policy said
      }
      await updateRule(deps.db, request.params.id, rule, original);
      return { id: request.params.id, ...rule, original: original === undefined ? stored : original, reviewerSource };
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
