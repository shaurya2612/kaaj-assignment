/**
 * The stored PDF of a document, served inline so the review screen can open it in the browser's own
 * viewer at a cited page (`#page=3`). Content-addressed files never change, so they cache well.
 */
import { NotFoundError } from '@lender-match/db';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { ApiDeps } from '../deps';
import { errors, IdParams } from '../schemas';

/** A filename safe to put in a quoted header value. */
const headerName = (name: string) => name.replace(/[^\w .()-]/g, '_');

export const documentFileRoutes = (deps: ApiDeps): FastifyPluginAsyncZod => async (app) => {
  app.get(
    '/documents/:id/file',
    { schema: { tags: ['documents'], summary: 'The uploaded PDF itself, for viewing', params: IdParams, response: { 200: z.any().describe('the PDF file (application/pdf)'), ...errors(404) } } },
    async (request, reply) => {
      const doc = await deps.documents.repo.findById(request.params.id);
      if (!doc) throw new NotFoundError('document', request.params.id);
      const bytes = await deps.documents.storage.read(doc.storagePath);
      return reply
        .header('content-type', 'application/pdf')
        .header('content-disposition', `inline; filename="${headerName(doc.filename)}"`)
        .header('cache-control', 'private, max-age=86400, immutable')
        .send(Buffer.from(bytes));
    },
  );
};
