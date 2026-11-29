/** Read a version, compare a draft with the published policy, publish, and clone (D-010, D-048). */
import { diffPolicies } from '@lender-match/core';
import { cloneVersion, createLenderRepo, loadVersion, publishVersion, toPortablePolicy } from '@lender-match/db';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { ApiDeps } from '../deps';
import { errors, IdParams, Json, VersionBody } from '../schemas';
import { versionWithContradictions } from '../services/version-flags';

export const versionRoutes = (deps: ApiDeps): FastifyPluginAsyncZod => async (app) => {
  app.get(
    '/versions/:id',
    {
      schema: {
        tags: ['versions'],
        summary: 'The full policy: programs, rules with flags, clauses and the core checklist',
        params: IdParams,
        response: { 200: VersionBody, ...errors(404) },
      },
    },
    async (request) => versionWithContradictions(deps.db, request.params.id),
  );

  app.get(
    '/versions/:id/diff',
    {
      schema: {
        tags: ['versions'],
        summary: "What changed compared with the lender's published version (null when there is none)",
        params: IdParams,
        response: { 200: Json, ...errors(404) },
      },
    },
    async (request) => {
      const view = await loadVersion(deps.db, request.params.id);
      const publishedId = await createLenderRepo(deps.db).publishedVersionId(view.lenderId);
      if (!publishedId || publishedId === view.id) return { publishedVersionId: publishedId, diff: null };
      const published = await loadVersion(deps.db, publishedId);
      return { publishedVersionId: publishedId, diff: diffPolicies(toPortablePolicy(published), toPortablePolicy(view)) };
    },
  );

  app.post(
    '/versions/:id/publish',
    {
      schema: {
        tags: ['versions'],
        summary: 'Publish a draft; archives the previous published version. 409 while unmapped requirements are open',
        params: IdParams,
        response: { 200: z.object({ id: z.uuid(), status: z.literal('published'), archivedVersionId: z.uuid().nullable() }), ...errors(404, 409) },
      },
    },
    async (request) => {
      const { lenderId, archivedVersionId } = await publishVersion(deps.db, request.params.id);
      deps
        .triggerRecheck({ lenderId, versionId: request.params.id, previousVersionId: archivedVersionId })
        .catch((err) => request.log.warn(err, 'failed to trigger recheck-lender after publish'));
      return { id: request.params.id, status: 'published' as const, archivedVersionId };
    },
  );

  app.post(
    '/versions/:id/clone',
    {
      schema: {
        tags: ['versions'],
        summary: 'Copy a version into a new draft, to change a published policy',
        params: IdParams,
        response: { 201: z.object({ policyVersionId: z.uuid(), versionNo: z.number() }), ...errors(404) },
      },
    },
    async (request, reply) => reply.status(201).send(await cloneVersion(deps.db, request.params.id)),
  );
};
