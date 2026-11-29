/**
 * Builds the Fastify app (D-050): Zod schemas validate requests and describe routes for the OpenAPI
 * docs at `/docs`, and one error handler gives every failure the same shape. Routes stay thin; the
 * work happens in the db, ingestion and workflows packages.
 */
import multipart from '@fastify/multipart';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import Fastify from 'fastify';
import { jsonSchemaTransform, serializerCompiler, validatorCompiler, type ZodTypeProvider } from 'fastify-type-provider-zod';
import type { ApiDeps } from './deps';
import { errorHandler, notFoundHandler } from './errors';
import { applicationRoutes } from './routes/applications';
import { businessQuestionRoutes } from './routes/business-questions';
import { businessRoutes } from './routes/businesses';
import { catalogRoutes } from './routes/catalog';
import { documentFileRoutes } from './routes/document-file';
import { documentRoutes } from './routes/documents';
import { lenderRoutes } from './routes/lenders';
import { newFieldRoutes } from './routes/new-field';
import { programRoutes } from './routes/programs';
import { ruleRoutes } from './routes/rules';
import { underwritingRoutes } from './routes/underwriting';
import { unmappedRoutes } from './routes/unmapped';
import { versionRoutes } from './routes/versions';

/** Lender PDFs are small; this leaves room for long credit manuals. */
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export async function buildApp(deps: ApiDeps, options: { logger?: boolean } = {}) {
  const app = Fastify({ logger: options.logger ?? false }).withTypeProvider<ZodTypeProvider>();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.setErrorHandler(errorHandler);
  app.setNotFoundHandler(notFoundHandler);

  await app.register(multipart, { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } });
  await app.register(swagger, {
    openapi: {
      info: { title: 'Lender Match API', version: '0.1.0', description: 'Upload lender policy PDFs, review the extracted draft, and publish it.' },
      tags: [
        { name: 'documents', description: 'Upload a PDF and follow its extraction' },
        { name: 'versions', description: 'Policy versions: read, compare, publish, clone' },
        { name: 'rules', description: 'Edit the rules of a draft' },
        { name: 'programs', description: 'Edit the programs of a draft' },
        { name: 'unmapped', description: 'Resolve clauses that are not rules yet' },
        { name: 'lenders', description: 'Lenders and their versions' },
        { name: 'catalog', description: 'Fields and taxonomies' },
        { name: 'businesses', description: 'Businesses and their reusable profiles' },
        { name: 'applications', description: 'Loan requests and withdrawal' },
        { name: 'underwriting', description: 'Submit loan requests, follow progress, read results, and answer follow-ups' },
      ],
    },
    transform: jsonSchemaTransform,
  });
  await app.register(swaggerUi, { routePrefix: '/docs' });

  app.get('/health', { schema: { hide: true } }, async () => ({ ok: true }));
  for (const routes of [
    documentRoutes,
    documentFileRoutes,
    versionRoutes,
    ruleRoutes,
    programRoutes,
    unmappedRoutes,
    newFieldRoutes,
    lenderRoutes,
    catalogRoutes,
    businessRoutes,
    businessQuestionRoutes,
    applicationRoutes,
    underwritingRoutes,
  ]) {
    await app.register(routes(deps));
  }
  return app;
}
export type App = Awaited<ReturnType<typeof buildApp>>;
