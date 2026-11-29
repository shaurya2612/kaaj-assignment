/** API test helpers: the app on the test database with seeded catalog, and a saved draft to edit. */
import { Policy, type PolicyInput } from '@lender-match/core';
import { createDocumentRepo, createExtractionRunRepo, loadStartingData, saveDraftVersion, seedStartingData } from '@lender-match/db';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { useTestDb } from '../../../packages/db/test/helpers';
import { memoryStorage } from '../../../packages/ingestion/test/helpers';
import { buildApp, type App } from '../src/app';
import { createUnderwriteDeps, runUnderwriteInline, type IngestInput, type RecheckLenderInput, type UnderwriteInput } from '@lender-match/workflows';
import type { FieldReview } from '@lender-match/ingestion';
import type { FieldReviewer } from '../src/services/field-reviewer';

/** A field reviewer that answers `next` (ok by default) and records what it was asked. */
export function fakeFieldReviewer() {
  const ctx = {
    asked: [] as Parameters<FieldReviewer['review']>[0][],
    saved: 0,
    next: { verdict: 'ok', reason: '', duplicateOf: null, suggestion: null } as FieldReview,
  };
  const reviewer: FieldReviewer = {
    review: async (input) => (ctx.asked.push(input), ctx.next),
    saved: async () => void ctx.saved++,
  };
  return { ctx, reviewer };
}

export const PAGE_TEXT = 'Gold Silver\nMinimum FICO 720 680\nMaximum amount $250,000\nHomeowners only.';

export const draftPolicy = (): PolicyInput => ({
  lender: { slug: 'acme', name: 'Acme Capital' },
  programs: [
    { key: 'gold', name: 'Gold', rank: 1 },
    { key: 'silver', name: 'Silver', rank: 2 },
  ],
  rules: [
    { program: 'gold', operator: 'min', field: 'guarantor.fico', value: 720, severity: 'hard', source: { page: 1, quote: 'Minimum FICO 720 680' } },
    { program: 'silver', operator: 'min', field: 'guarantor.fico', value: 680, severity: 'hard', source: { page: 1, quote: 'Minimum FICO 720 680' } },
    { program: null, operator: 'max', field: 'loan.amount', value: 250000, severity: 'hard', source: { page: 1, quote: 'Maximum amount $250,000' } },
  ],
  unmapped: [{ source: { page: 1, quote: 'Homeowners only.' }, reason: 'no field', kind: 'field', term: 'homeownership' }],
});

/**
 * The app on the test database, with the starting catalog seeded and every workflow start recorded.
 * With `underwrite: 'inline'`, starting `underwrite` also runs its real steps in-process (no Hatchet engine).
 */
export function useApi(options: { underwrite?: 'record' | 'inline' } = {}) {
  const db = useTestDb();
  const started: IngestInput[] = [];
  const underwriteStarted: UnderwriteInput[] = [];
  const recheckStarted: RecheckLenderInput[] = [];
  const fields = fakeFieldReviewer();
  const ctx = {
    db,
    started,
    underwriteStarted,
    recheckStarted,
    app: undefined as unknown as App,
    storage: memoryStorage(),
    fieldReview: fields.ctx,
  };
  beforeAll(async () => {
    ctx.app = await buildApp({
      db,
      documents: { repo: createDocumentRepo(db), storage: ctx.storage },
      trigger: async (input) => {
        started.push(input);
        return `hatchet-${started.length}`;
      },
      triggerUnderwrite: async (input) => {
        underwriteStarted.push(input);
        if (options.underwrite === 'inline') await runUnderwriteInline(createUnderwriteDeps(db), input);
        return `hatchet-uw-${underwriteStarted.length}`;
      },
      triggerRecheck: async (input) => {
        recheckStarted.push(input);
        return `hatchet-rc-${recheckStarted.length}`;
      },
      fieldReviewer: fields.reviewer,
    });
  });
  afterAll(() => ctx.app.close());
  beforeEach(async () => {
    started.length = 0;
    underwriteStarted.length = 0;
    recheckStarted.length = 0;
    Object.assign(fields.ctx, fakeFieldReviewer().ctx);
    await seedStartingData(db, loadStartingData());
  });
  return ctx;
}

/** A document with page text and a saved draft of `policy`; returns the draft's version id. */
export async function saveDraft(db: ReturnType<typeof useTestDb>, policy: PolicyInput = draftPolicy(), sha = 'a'.repeat(64)) {
  const repo = createDocumentRepo(db);
  const doc = (await repo.insert({ lenderId: null, filename: 'acme.pdf', sha256: sha, storagePath: `policies/${sha}.pdf`, sizeBytes: 1 }))!;
  await repo.savePages(doc.id, { pageCount: 1, pages: [{ page: 1, text: PAGE_TEXT }] });
  const run = await createExtractionRunRepo(db).create(doc.id);
  const saved = await saveDraftVersion(db, { policy: Policy.parse(policy), documentId: doc.id, extractionRunId: run.id });
  return saved.policyVersionId;
}

/** A multipart body with one file part (and optional text fields before it). */
export function multipart(file: { name: string; bytes: Uint8Array } | null, fields: Record<string, string> = {}) {
  const boundary = '----lendermatchtest';
  const parts: Buffer[] = Object.entries(fields).map(([k, v]) => Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
  if (file) {
    parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${file.name}"\r\nContent-Type: application/pdf\r\n\r\n`));
    parts.push(Buffer.from(file.bytes), Buffer.from('\r\n'));
  }
  parts.push(Buffer.from(`--${boundary}--\r\n`));
  return { payload: Buffer.concat(parts), headers: { 'content-type': `multipart/form-data; boundary=${boundary}` } };
}
