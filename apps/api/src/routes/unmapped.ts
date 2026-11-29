/**
 * Resolve a clause in a draft (D-038, D-050): `dismissed` with a reason, `manual_check` (becomes an
 * underwriter-review rule), or `new_field` with a rule on an existing field (add the field first
 * with POST /field-definitions if it's new). Unresolved unmapped requirements block publishing.
 * A decision can be undone while the version is a draft (D-054).
 */
import { loadVersion, reopenClause, resolveClause, versionOfClause } from '@lender-match/db';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { ApiDeps } from '../deps';
import { errors, IdParams } from '../schemas';
import { checkedRule, parseRule } from '../services/checked-rule';

const ResolveBody = z.discriminatedUnion('resolution', [
  z.object({ resolution: z.literal('dismissed'), note: z.string().trim().min(1, 'say why it is dismissed') }),
  z.object({ resolution: z.literal('manual_check'), note: z.string().nullish() }),
  z.object({ resolution: z.literal('new_field'), rule: z.record(z.string(), z.unknown()), note: z.string().nullish() }),
]);

export const unmappedRoutes = (deps: ApiDeps): FastifyPluginAsyncZod => async (app) => {
  app.post(
    '/unmapped/:id/resolve',
    {
      schema: {
        tags: ['unmapped'],
        summary: 'Resolve a clause: dismiss it, make it a manual check, or replace it with a rule',
        params: IdParams,
        body: ResolveBody,
        response: { 200: z.object({ id: z.uuid(), resolution: z.string(), resolvedRuleId: z.uuid().nullable() }), ...errors(404, 409, 422) },
      },
    },
    async (request) => {
      const body = request.body;
      if (body.resolution !== 'new_field') {
        const { resolvedRuleId } = await resolveClause(deps.db, request.params.id, body.resolution === 'dismissed' ? body : { ...body, note: body.note ?? null });
        return { id: request.params.id, resolution: body.resolution, resolvedRuleId };
      }
      const view = await loadVersion(deps.db, await versionOfClause(deps.db, request.params.id));
      const rule = await checkedRule(deps, view, parseRule({ reviewStatus: 'edited', ...body.rule }, 'body.rule'), null, { prefix: 'body.rule' });
      const { resolvedRuleId } = await resolveClause(deps.db, request.params.id, { resolution: 'new_field', rule, note: body.note ?? null });
      return { id: request.params.id, resolution: body.resolution, resolvedRuleId };
    },
  );

  app.post(
    '/unmapped/:id/reopen',
    {
      schema: {
        tags: ['unmapped'],
        summary: 'Undo the decision on a clause; removes the rule it added. 409 if there is none',
        params: IdParams,
        response: { 200: z.object({ id: z.uuid(), resolution: z.null() }), ...errors(404, 409) },
      },
    },
    async (request) => {
      await reopenClause(deps.db, request.params.id);
      return { id: request.params.id, resolution: null };
    },
  );
};
