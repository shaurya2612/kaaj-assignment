import { readFileSync } from 'node:fs';
import type { CatalogContext, ExtractionRun, ReadBack } from '@lender-match/db';
import { describe, expect, it, vi } from 'vitest';
import { memoryRepo, memoryStorage } from '../../../../ingestion/test/helpers';
import { makePdf } from '../../../../ingestion/test/helpers';
import { seedValidationOf, seedVocabulary } from '../../../../ingestion/test/policies';
import { extractTextStep, InvalidExtractionError, llmExtractStep, readBackStep, saveDraftStep, validateStep } from '../steps';
import type { IngestDeps } from '../types';

const example = JSON.parse(readFileSync(new URL('../../../../ingestion/src/extraction/prompt/example-output.json', import.meta.url), 'utf8'));
const catalog: CatalogContext = {
  vocabulary: seedVocabulary,
  optionsOf: () => null,
  validationOf: seedValidationOf,
  checklist: { coreFields: ['guarantor.fico'], derivedFrom: {} },
};

/** In-memory dependencies around one stored document and one extraction run. */
async function setup(run: Partial<ExtractionRun> = {}) {
  const repo = memoryRepo();
  const storage = memoryStorage();
  await storage.write('policies/doc.pdf', await makePdf(['Minimum FICO 720 680']));
  repo.docs.push({ id: 'doc', lenderId: null, filename: 'guide.pdf', sha256: 'x', storagePath: 'policies/doc.pdf', sizeBytes: 1, pageCount: null });
  const state = { id: 'run', status: 'queued', model: null, rawOutput: null, readBack: null, ...run } as ExtractionRun;
  const deps = {
    runs: {
      get: vi.fn(async () => state),
      setStatus: vi.fn(async (_id: string, status: ExtractionRun['status']) => void (state.status = status)),
      saveExtraction: vi.fn(async (_id: string, r: { model: string; rawOutput: unknown }) => void Object.assign(state, r)),
      saveReadBack: vi.fn(async (_id: string, readBack: ReadBack) => void (state.readBack = readBack)),
      finish: vi.fn(async () => void (state.status = 'pending_review')),
      fail: vi.fn(),
    },
    documents: { repo, storage },
    promptFields: vi.fn(async () => []),
    catalog: vi.fn(async () => catalog),
    lenderName: vi.fn(async (id: string) => (id === 'acme' ? 'Acme Capital' : null)),
    publishedProgramNames: vi.fn(async (id: string) => (id === 'acme' ? ['Tier 1', 'Tier 2'] : [])),
    extract: vi.fn<IngestDeps['extract']>(async () => ({ output: example, model: 'luna', promptVersion: 'v2', rounds: [], toolCalls: [], totalMs: 1000 })),
    verify: vi.fn<IngestDeps['verify']>(async () => [{ index: 0, agrees: false, reason: 'reads as 680' }]),
    saveDraft: vi.fn<IngestDeps['saveDraft']>(async () => ({ policyVersionId: 'v1', lenderId: 'l1', versionNo: 1, created: true })),
  } satisfies IngestDeps;
  return { deps, state, input: { extractionRunId: 'run', documentId: 'doc' } };
}

describe('extractTextStep', () => {
  it('marks the run extracting and saves the page text', async () => {
    const { deps, state, input } = await setup();
    expect(await extractTextStep(deps, input)).toEqual({ pageCount: 1 });
    expect(state.status).toBe('extracting');
    expect(await deps.documents.repo.findPages('doc')).toEqual([{ page: 1, text: 'Minimum FICO 720 680' }]);
  });
});

describe('llmExtractStep', () => {
  it('runs the model on the stored PDF and page text, and saves its output', async () => {
    const { deps, state, input } = await setup();
    await extractTextStep(deps, input);
    expect(await llmExtractStep(deps, input)).toMatchObject({ reusedSavedOutput: false, model: 'luna' });
    expect(deps.extract.mock.calls[0]![0].doc).toMatchObject({ filename: 'guide.pdf', pages: [{ page: 1 }], lenderName: null });
    expect(state.rawOutput).toBe(example);
  });

  it("gives the model the name and published program names of the lender the document is filed under (D-051, D-098)", async () => {
    const { deps, input } = await setup();
    await extractTextStep(deps, input);
    deps.documents.repo.docs[0]!.lenderId = 'acme';
    await llmExtractStep(deps, input);
    expect(deps.extract.mock.calls[0]![0].doc.lenderName).toBe('Acme Capital');
    expect(deps.extract.mock.calls[0]![0].doc.existingPrograms).toEqual(['Tier 1', 'Tier 2']);
  });

  it('reuses saved output instead of calling the model again (D-049)', async () => {
    const { deps, input } = await setup({ rawOutput: example, model: 'luna' });
    expect(await llmExtractStep(deps, input)).toEqual({ reusedSavedOutput: true, model: 'luna' });
    expect(deps.extract).not.toHaveBeenCalled();
  });
});

describe('validateStep', () => {
  it('marks the run validating and reports what the draft contains', async () => {
    const { deps, state, input } = await setup({ rawOutput: example });
    const result = await validateStep(deps, input);
    expect(state.status).toBe('validating');
    expect(result.rules).toBe(example.rules.length);
    expect(result.clauses).toBeGreaterThanOrEqual(example.unmapped.length + example.notRequirements.length);
  });

  it('fails for good when the output is not a valid policy', async () => {
    const { deps, input } = await setup({ rawOutput: { ...example, programs: [{ key: 'Bad Key' }] } });
    await expect(validateStep(deps, input)).rejects.toBeInstanceOf(InvalidExtractionError);
  });
});

describe('readBackStep', () => {
  it('saves the verdicts, and reuses them on a second run', async () => {
    const { deps, state, input } = await setup({ rawOutput: example, model: 'luna' });
    expect(await readBackStep(deps, input, false)).toEqual({ verified: true, disagreements: 1 });
    expect(deps.verify.mock.calls[0]![2]).toBe('luna');
    expect(state.readBack).toEqual({ verdicts: [{ index: 0, agrees: false, reason: 'reads as 680' }] });
    await readBackStep(deps, input, false);
    expect(deps.verify).toHaveBeenCalledTimes(1);
  });

  it('throws so Hatchet retries, but records the error on the last attempt', async () => {
    const { deps, state, input } = await setup({ rawOutput: example });
    deps.verify.mockRejectedValue(new Error('rate limited'));
    await expect(readBackStep(deps, input, false)).rejects.toThrow('rate limited');
    expect(await readBackStep(deps, input, true)).toEqual({ verified: false, disagreements: 0 });
    expect(state.readBack).toEqual({ error: 'rate limited' });
  });
});

describe('saveDraftStep', () => {
  it('saves the draft with the read-back flags and finishes the run', async () => {
    const { deps, state, input } = await setup({ rawOutput: example, readBack: { verdicts: [{ index: 0, agrees: false, reason: 'reads as 680' }] } });
    await extractTextStep(deps, input);
    expect(await saveDraftStep(deps, input)).toMatchObject({ policyVersionId: 'v1' });
    const saved = deps.saveDraft.mock.calls[0]![0];
    expect(saved).toMatchObject({ documentId: 'doc', extractionRunId: 'run', changeNote: 'Extracted from guide.pdf' });
    expect(saved.policy.rules[0]!.flags).toContainEqual({ code: 'reads_differently', message: 'reads as 680' });
    expect(state.status).toBe('pending_review');
  });

  it('saves without read-back flags when the read-back failed', async () => {
    const { deps, input } = await setup({ rawOutput: example, readBack: { error: 'down' } });
    await saveDraftStep(deps, input);
    expect(deps.saveDraft.mock.calls[0]![0].policy.rules.flatMap((r) => r.flags).some((f) => f.code === 'reads_differently')).toBe(false);
  });

  it('refuses to build a draft before the model has run', async () => {
    const { deps, input } = await setup();
    await expect(saveDraftStep(deps, input)).rejects.toThrow('no model output yet');
  });
});
