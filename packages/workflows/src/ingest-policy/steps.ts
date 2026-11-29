/**
 * The ingest-policy steps as plain functions (D-049), so they are tested without Hatchet. Each is safe
 * to run twice: text extraction overwrites the same pages, the model calls are skipped once their
 * results are saved, and the draft is saved at most once per extraction run. The draft is rebuilt from stored
 * data in each step that needs it, since steps pass only IDs.
 */
import { applyVerdicts, extractDocumentText, prepareDraft } from '@lender-match/ingestion';
import type { IngestDeps, IngestInput } from './types';

export class InvalidExtractionError extends Error {
  override name = 'InvalidExtractionError';
}

async function loadRun(deps: IngestDeps, id: string) {
  const run = await deps.runs.get(id);
  if (!run) throw new Error(`extraction run ${id} not found`);
  return run;
}

async function buildDraft(deps: IngestDeps, input: IngestInput) {
  const run = await loadRun(deps, input.extractionRunId);
  if (run.rawOutput == null) throw new Error(`extraction run ${run.id} has no model output yet`);
  const [ctx, pages] = await Promise.all([deps.catalog(), deps.documents.repo.findPages(input.documentId)]);
  const draft = prepareDraft(run.rawOutput, { ...ctx, pages: pages ?? [] });
  if (!draft.policy) throw new InvalidExtractionError(`the model's output isn't a valid policy: ${draft.issues.join('; ')}`);
  return { run, ctx, policy: draft.policy };
}

export async function extractTextStep(deps: IngestDeps, input: IngestInput) {
  await deps.runs.setStatus(input.extractionRunId, 'extracting');
  const { pageCount } = await extractDocumentText(deps.documents, input.documentId);
  return { pageCount };
}

export async function llmExtractStep(deps: IngestDeps, input: IngestInput) {
  const run = await loadRun(deps, input.extractionRunId);
  if (run.rawOutput != null) return { reusedSavedOutput: true, model: run.model };
  const document = await deps.documents.repo.findById(input.documentId);
  if (!document) throw new Error(`document ${input.documentId} not found`);
  const [pdf, pages, fields, lenderName, existingPrograms] = await Promise.all([
    deps.documents.storage.read(document.storagePath),
    deps.documents.repo.findPages(document.id),
    deps.promptFields(),
    document.lenderId ? deps.lenderName(document.lenderId) : null,
    document.lenderId ? deps.publishedProgramNames(document.lenderId) : [],
  ]);
  const result = await deps.extract({ doc: { filename: document.filename, pdf, pages: pages ?? [], lenderName, existingPrograms }, fields });
  await deps.runs.saveExtraction(run.id, { model: result.model, promptVersion: result.promptVersion, rawOutput: result.output });
  return { reusedSavedOutput: false, model: result.model, rounds: result.rounds.length, seconds: Math.round(result.totalMs / 1000) };
}

/** Fails for good when the output can't become a policy: retrying the same output can't help. */
export async function validateStep(deps: IngestDeps, input: IngestInput) {
  await deps.runs.setStatus(input.extractionRunId, 'validating');
  const { policy } = await buildDraft(deps, input);
  return {
    rules: policy.rules.length,
    flaggedRules: policy.rules.filter((r) => r.flags.length).length,
    clauses: policy.unmapped.length,
  };
}

/** On the last attempt a failure is recorded instead of thrown: the draft is still worth reviewing. */
export async function readBackStep(deps: IngestDeps, input: IngestInput, lastAttempt: boolean) {
  const { run, ctx, policy } = await buildDraft(deps, input);
  if (run.readBack && 'verdicts' in run.readBack) {
    return { verified: true, disagreements: run.readBack.verdicts.filter((v) => !v.agrees).length };
  }
  try {
    const verdicts = await deps.verify(policy, ctx.vocabulary, run.model ?? '');
    await deps.runs.saveReadBack(run.id, { verdicts });
    return { verified: true, disagreements: verdicts.filter((v) => !v.agrees).length };
  } catch (err) {
    if (!lastAttempt) throw err;
    await deps.runs.saveReadBack(run.id, { error: (err as Error).message });
    return { verified: false, disagreements: 0 };
  }
}

export async function saveDraftStep(deps: IngestDeps, input: IngestInput) {
  const { run, policy } = await buildDraft(deps, input);
  const verdicts = run.readBack && 'verdicts' in run.readBack ? run.readBack.verdicts : [];
  const document = await deps.documents.repo.findById(input.documentId);
  const saved = await deps.saveDraft({
    policy: applyVerdicts(policy, verdicts),
    documentId: input.documentId,
    extractionRunId: run.id,
    changeNote: document ? `Extracted from ${document.filename}` : null,
  });
  await deps.runs.finish(run.id);
  return saved;
}
