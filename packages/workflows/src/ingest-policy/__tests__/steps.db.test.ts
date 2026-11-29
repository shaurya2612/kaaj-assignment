/**
 * The end-to-end smoke test (D-071): an uploaded PDF goes through every ingest-policy step against a
 * real Postgres, real repositories and local file storage, and comes out as a draft ready for review.
 * Only the model calls are faked, with the prompt's worked example as the model's answer.
 */
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { documentStatus, loadStartingData, loadVersion, seedStartingData } from '@lender-match/db';
import { createLocalStorage } from '@lender-match/ingestion';
import type OpenAI from 'openai';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useTestDb } from '../../../../db/test/helpers';
import { makePdf } from '../../../../ingestion/test/helpers';
import { createIngestDeps } from '../create-deps';
import { startIngestion } from '../start-ingestion';
import { extractTextStep, llmExtractStep, readBackStep, saveDraftStep, validateStep } from '../steps';
import type { IngestDeps } from '../types';

const example = JSON.parse(readFileSync(new URL('../../../../ingestion/src/extraction/prompt/example-output.json', import.meta.url), 'utf8'));

describe('ingest-policy steps, end to end', () => {
  const db = useTestDb();
  beforeEach(() => seedStartingData(db, loadStartingData()));

  it('turns an uploaded PDF into a draft ready for review, with the model faked', async () => {
    const real = createIngestDeps(db, {} as OpenAI);
    const documents = { ...real.documents, storage: createLocalStorage(mkdtempSync(join(tmpdir(), 'ingest-smoke-'))) };
    const deps: IngestDeps = {
      ...real,
      documents,
      extract: vi.fn<IngestDeps['extract']>(async () => ({ output: example, model: 'fake-model', promptVersion: 'v-test', rounds: [], toolCalls: [], totalMs: 10 })),
      verify: vi.fn<IngestDeps['verify']>(async () => []),
    };

    const started = await startIngestion(
      { documents, runs: real.runs as never, trigger: async () => 'hatchet-run' },
      { filename: 'example-capital.pdf', bytes: await makePdf(['Example Capital equipment finance guidelines. Minimum FICO 700.']) },
    );
    const input = { extractionRunId: started.extractionRunId, documentId: started.documentId };
    expect(await extractTextStep(deps, input)).toEqual({ pageCount: 1 });
    expect(await llmExtractStep(deps, input)).toMatchObject({ reusedSavedOutput: false, model: 'fake-model' });
    expect((await validateStep(deps, input)).rules).toBe(example.rules.length);
    expect(await readBackStep(deps, input, true)).toEqual({ verified: true, disagreements: 0 });
    const saved = await saveDraftStep(deps, input);

    const status = await documentStatus(db, started.documentId);
    expect(status).toMatchObject({ lenderName: 'Example Capital', pageCount: 1 });
    expect(status!.runs[0]).toMatchObject({ status: 'pending_review', draftVersionId: saved.policyVersionId });
    const draft = await loadVersion(db, saved.policyVersionId);
    expect(draft).toMatchObject({ status: 'draft', versionNo: 1, sourceDocumentId: started.documentId });
    expect(draft.rules).toHaveLength(example.rules.length);
    expect(draft.rules.every((r) => r.source && r.source.page >= 1 && r.source.quote)).toBe(true);
    expect(draft.coreChecklist.length).toBeGreaterThan(0);
  });
});
