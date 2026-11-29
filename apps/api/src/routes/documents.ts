/**
 * Upload a lender PDF (multipart `file`, with `lenderId` for an existing lender or `lenderName` for a
 * new one, both before the file), which starts ingestion and returns 202 at once (D-004, D-051); then
 * follow the document's extraction runs until a draft is ready.
 */
import { createExtractionRunRepo, createLenderRepo, documentStatus, recentDocuments } from '@lender-match/db';
import { restartIngestion, startIngestion } from '@lender-match/workflows';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { ApiDeps } from '../deps';
import { ValidationError } from '../errors';
import { errors, IdParams, Json } from '../schemas';
import { uploadLender } from '../services/upload-lender';

const Started = z.object({ documentId: z.uuid(), extractionRunId: z.uuid(), hatchetRunId: z.string(), duplicateDocument: z.boolean() });

export const documentRoutes = (deps: ApiDeps): FastifyPluginAsyncZod => async (app) => {
  app.post(
    '/documents',
    {
      schema: {
        tags: ['documents'],
        summary: 'Upload a policy PDF and start extracting it',
        consumes: ['multipart/form-data'],
        response: { 202: Started, ...errors(404, 409, 422) },
      },
    },
    async (request, reply) => {
      const file = await request.file();
      if (!file) throw new ValidationError([{ path: 'body.file', message: 'a PDF file is required' }]);
      const bytes = new Uint8Array(await file.toBuffer());
      const lender = await uploadLender(deps.db, file.fields);
      try {
        const started = await startIngestion(
          { documents: deps.documents, runs: createExtractionRunRepo(deps.db), trigger: deps.trigger },
          { filename: file.filename, bytes, lenderId: lender?.id ?? null },
        );
        return reply.status(202).send(started);
      } catch (err) {
        // A lender made just for this upload shouldn't outlive a refused upload.
        if (lender?.created) await createLenderRepo(deps.db).removeIfUnused(lender.id);
        throw err;
      }
    },
  );

  app.get(
    '/documents',
    { schema: { tags: ['documents'], summary: 'Recent uploads with their lender and latest run status', response: { 200: z.array(Json) } } },
    async () => recentDocuments(deps.db),
  );

  app.post(
    '/documents/:id/retry',
    { schema: { tags: ['documents'], summary: 'Read a stored document again, as a new run', params: IdParams, response: { 202: Started, ...errors(404) } } },
    async (request, reply) => {
      await documentStatus(deps.db, request.params.id); // 404 for an unknown document
      const started = await restartIngestion({ documents: deps.documents, runs: createExtractionRunRepo(deps.db), trigger: deps.trigger }, request.params.id);
      return reply.status(202).send(started);
    },
  );

  app.get(
    '/documents/:id',
    { schema: { tags: ['documents'], summary: 'A document and its extraction runs, newest first', params: IdParams, response: { 200: Json, ...errors(404) } } },
    async (request) => documentStatus(deps.db, request.params.id),
  );
};
