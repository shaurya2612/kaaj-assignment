/** Child task step (retried): evaluates one batch of published lenders and upserts their results. */
import { evaluatePolicy, toNested } from '@lender-match/core';
import { matchToResultRow } from './to-result-row';
import type { EvaluateBatchInput, UnderwriteDeps } from './types';

export async function evaluateBatchStep(deps: UnderwriteDeps, input: EvaluateBatchInput, retryCount: number) {
  const [run, { catalog, taxonomy }, policies] = await Promise.all([
    deps.runs.get(input.runId),
    deps.loadCatalog(),
    deps.loadPublishedPolicies(input.lenderIds),
  ]);
  if (!run) throw new Error(`underwriting run ${input.runId} not found`);

  for (const p of policies) {
    const matchesAlways =
      input.alwaysFailLender && (p.lenderSlug === input.alwaysFailLender || p.lenderId === input.alwaysFailLender);
    if (matchesAlways) throw new Error(`Simulated failure for ${p.lenderName}`);
    const matchesOnce =
      retryCount === 0 &&
      input.failOnceLender &&
      (p.lenderSlug === input.failOnceLender || p.lenderId === input.failOnceLender);
    if (matchesOnce) throw new Error(`Simulated transient failure for ${p.lenderName} (attempt 1)`);
  }

  const features = run.features ?? {};
  const nested = toNested(features);
  const taxonomyIndex = deps.taxonomyIndex(taxonomy);
  const rows = policies.map((record) => {
    const compiled = deps.compilePolicy(record);
    const match = evaluatePolicy({
      lenderId: record.lenderId,
      policyVersionId: record.policyVersionId,
      policy: record.policy,
      answers: features,
      features,
      nested,
      compiled: compiled.expressions,
      taxonomyIndex,
      asOf: run.asOf,
      taxonomy,
      catalog,
    });
    return matchToResultRow(match);
  });

  await deps.results.upsertBatch(run.id, rows);
  if (rows.length) await deps.runs.incrementCompleted(run.id, rows.length);
  return { lenderIds: rows.map((r) => r.lenderId) };
}
