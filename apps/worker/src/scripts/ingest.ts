/**
 * Uploads a PDF and runs the ingest-policy workflow on the running worker, printing each status change
 * from our database until the draft is ready or the run fails.
 * Usage: pnpm ingest <file.pdf> [--lender "Name"] [--fail-once extract-text|llm-extract|read-back]
 */
import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { createDb, createDocumentRepo, createExtractionRunRepo, createLenderRepo, policyVersions, programs, rules, unmappedClauses } from '@lender-match/db';
import { createLocalStorage, lenderSlug, storageDirFromEnv } from '@lender-match/ingestion';
import { ingestPolicy, RETRIED_STEPS, startIngestion, type RetriedStep } from '@lender-match/workflows';
import { count, eq } from 'drizzle-orm';

const { positionals, values } = parseArgs({ allowPositionals: true, options: { 'fail-once': { type: 'string' }, lender: { type: 'string' } } });
const failOnce = (values['fail-once'] ?? null) as RetriedStep | null;
if (failOnce && !RETRIED_STEPS.includes(failOnce)) throw new Error(`--fail-once must be one of ${RETRIED_STEPS.join(', ')}`);
const file = resolve(process.env.INIT_CWD ?? process.cwd(), positionals[0] ?? '');

const { db, close } = createDb();
const runs = createExtractionRunRepo(db);
try {
  const lender = values.lender ? await createLenderRepo(db).ensure({ slug: lenderSlug(values.lender), name: values.lender }) : null;
  const started = await startIngestion(
    {
      documents: { repo: createDocumentRepo(db), storage: createLocalStorage(storageDirFromEnv()) },
      runs,
      trigger: async (input) => (await ingestPolicy.runNoWait(input)).getWorkflowRunId(),
    },
    { filename: basename(file), bytes: new Uint8Array(readFileSync(file)), lenderId: lender?.id ?? null },
    { failOnce },
  );
  console.log(`Document ${started.documentId}${started.duplicateDocument ? ' (already stored)' : ''}; run ${started.extractionRunId}`);
  console.log(`Hatchet run ${started.hatchetRunId}: http://localhost:8888`);

  const t0 = Date.now();
  let last = '';
  for (;;) {
    const run = await runs.get(started.extractionRunId);
    if (run && run.status !== last) console.log(`  ${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s  ${(last = run.status)}`);
    if (run?.status === 'failed') throw new Error(`ingestion failed:\n${run.error}`);
    if (run?.status === 'pending_review') break;
    await new Promise((r) => setTimeout(r, 2000));
  }

  const [version] = await db.select().from(policyVersions).where(eq(policyVersions.extractionRunId, started.extractionRunId));
  const n = async (table: typeof rules | typeof programs | typeof unmappedClauses) =>
    (await db.select({ n: count() }).from(table).where(eq(table.policyVersionId, version!.id)))[0]!.n;
  console.log(`Draft v${version!.versionNo} (${version!.id}): ${await n(programs)} programs, ${await n(rules)} rules, ${await n(unmappedClauses)} clauses`);
} finally {
  await close();
}
