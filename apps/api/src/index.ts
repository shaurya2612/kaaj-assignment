/**
 * The HTTP API process: connects to Postgres, local storage and Hatchet, then serves the routes and
 * the OpenAPI docs at /docs. Port from API_PORT (default 3001).
 */
import { createDb, createDocumentRepo } from '@lender-match/db';
import { createLocalStorage, createOpenAIClient, storageDirFromEnv } from '@lender-match/ingestion';
import { ingestPolicy, recheckLender, underwrite } from '@lender-match/workflows';
import { buildApp } from './app';
import { createFieldReviewer, lazyFieldReviewer } from './services/field-reviewer';

const { db, close } = createDb();
const app = await buildApp(
  {
    db,
    documents: { repo: createDocumentRepo(db), storage: createLocalStorage(storageDirFromEnv()) },
    trigger: async (input) => (await ingestPolicy.runNoWait(input)).getWorkflowRunId(),
    triggerUnderwrite: async (input) => (await underwrite.runNoWait(input)).getWorkflowRunId(),
    triggerRecheck: async (input) => (await recheckLender.runNoWait(input)).getWorkflowRunId(),
    faultInjection: process.env.ENABLE_FAULT_INJECTION === '1',
    fieldReviewer: lazyFieldReviewer(!!process.env.OPENAI_API_KEY, () => createFieldReviewer(db, createOpenAIClient())),
  },
  { logger: true },
);
app.addHook('onClose', () => close());

const port = Number(process.env.API_PORT ?? 3001);
await app.listen({ port, host: '127.0.0.1' });
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => void app.close());
