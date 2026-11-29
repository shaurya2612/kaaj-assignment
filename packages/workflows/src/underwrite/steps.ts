/** Parent step functions for `underwrite` so every step is unit-testable without Hatchet (D-004). */
import { checkCompleteness, deriveFeatures } from '@lender-match/core';
import { errorMessage } from '../error-message';
import { chunk, errorResultRow } from './to-result-row';
import type { EvaluateBatchInput, FailedLender, LenderTarget, UnderwriteDeps, UnderwriteInput } from './types';

export class IncompleteApplicationError extends Error {
  override name = 'IncompleteApplicationError';
}

export function lendersPerChild(): number {
  const raw = Number(process.env.LENDERS_PER_CHILD ?? 1);
  return Number.isInteger(raw) && raw >= 1 ? raw : 1;
}

/** One plain sentence naming every missing answer, e.g. "2 answers are missing: A and B. …" (D-089). */
export function missingAnswersMessage(labels: readonly string[]): string {
  const list = labels.length <= 1 ? labels.join('') : `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
  const lead = labels.length === 1 ? '1 answer is missing' : `${labels.length} answers are missing`;
  return `${lead}: ${list}. Answer ${labels.length === 1 ? 'it' : 'them'}, then check lenders again.`;
}

/** Step 1 (no retries): verifies required core fields in play are answered. */
export async function validateApplicationStep(deps: UnderwriteDeps, input: UnderwriteInput) {
  await deps.runs.setStatus(input.runId, 'validating');
  const [run, app, { catalog, taxonomy }] = await Promise.all([
    deps.runs.get(input.runId),
    deps.applications.get(input.applicationId),
    deps.loadCatalog(),
  ]);
  if (!run) throw new Error(`underwriting run ${input.runId} not found`);
  const checked = checkCompleteness(app.answers, catalog, 'all', { taxonomy, asOf: run.asOf });
  if (!checked.complete) {
    throw new IncompleteApplicationError(missingAnswersMessage(checked.missing.map((m) => m.label)));
  }
  return { valid: true };
}

/** Step 2: derives features once as of `asOf`, saves snapshot, and resolves target published lenders. */
export async function deriveFeaturesStep(deps: UnderwriteDeps, input: UnderwriteInput) {
  const [run, app, { taxonomy }, policies] = await Promise.all([
    deps.runs.get(input.runId),
    deps.applications.get(input.applicationId),
    deps.loadCatalog(),
    deps.loadPublishedPolicies(input.lenderIds ?? undefined),
  ]);
  if (!run) throw new Error(`underwriting run ${input.runId} not found`);
  const features = deriveFeatures(app.answers, run.asOf, taxonomy);
  await deps.runs.saveFeatures(run.id, features, run.asOf, policies.length);
  await deps.runs.setStatus(run.id, 'evaluating', { totalLenders: policies.length });
  const targets: LenderTarget[] = policies.map((p) => ({
    lenderId: p.lenderId,
    policyVersionId: p.policyVersionId,
    lenderSlug: p.lenderSlug,
  }));
  return { totalLenders: targets.length, targets };
}

/** Step 3: fans out lender batches in parallel with Promise.allSettled so one failure doesn't sink the run. */
export async function evaluateLendersStep(
  input: UnderwriteInput,
  targets: readonly LenderTarget[],
  runBatch: (batchInput: EvaluateBatchInput) => Promise<unknown>,
  batchSize = lendersPerChild(),
) {
  const batches = chunk(targets, batchSize);
  const settled = await Promise.allSettled(
    batches.map((batch) =>
      runBatch({
        runId: input.runId,
        applicationId: input.applicationId,
        lenderIds: batch.map((t) => t.lenderId),
        failOnceLender: input.failOnceLender ?? null,
        alwaysFailLender: input.alwaysFailLender ?? null,
      }),
    ),
  );
  const failed: FailedLender[] = [];
  settled.forEach((outcome, i) => {
    if (outcome.status === 'rejected') {
      const msg = errorMessage(outcome.reason);
      for (const target of batches[i]!) failed.push({ lenderId: target.lenderId, policyVersionId: target.policyVersionId, error: msg });
    }
  });
  return { total: targets.length, failed };
}

/** Step 4: records error results for any exhausted children and marks the run completed. */
export async function rankAndPersistStep(deps: UnderwriteDeps, input: UnderwriteInput, failed: readonly FailedLender[]) {
  if (failed.length) {
    await deps.results.upsertBatch(
      input.runId,
      failed.map((f) => errorResultRow(f.lenderId, f.policyVersionId, f.error)),
    );
    await deps.runs.incrementCompleted(input.runId, failed.length);
  }
  await deps.runs.setStatus(input.runId, 'completed');
  return { completed: true, failedCount: failed.length };
}
