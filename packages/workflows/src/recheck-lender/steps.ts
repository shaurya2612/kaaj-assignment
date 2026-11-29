/** Plain step functions for `recheck-lender`: carry over unaffected apps and batch-recheck affected ones. */
import { chunk, matchToResultRow } from '../underwrite/to-result-row';
import { classifyRecheckApps } from './classify-recheck';
import { buildCarriedRow, evaluateRecheckApp } from './recheck-helpers';
import type { RecheckBatchInput, RecheckDeps, RecheckLenderInput } from './types';

/** Marks a claimed re-check run done, counting its one lender only once across retries. */
async function finishRecheckRun(deps: RecheckDeps, run: { id: string; completedLenders: number }) {
  if (run.completedLenders < 1) await deps.runs.incrementCompleted(run.id, 1);
  await deps.runs.setStatus(run.id, 'completed');
}

/** Classifies open submitted apps, writes carried-over results immediately, and returns IDs to re-evaluate. */
export async function planRecheckStep(deps: RecheckDeps, input: RecheckLenderInput) {
  const [newPolicy, previousPolicy, matching, apps, latestByApp] = await Promise.all([
    deps.loadVersionPolicy(input.versionId),
    input.previousVersionId ? deps.loadVersionPolicy(input.previousVersionId) : Promise.resolve(null),
    deps.loadCatalog(),
    deps.listOpenSubmitted(),
    deps.listLatestResults(input.lenderId),
  ]);
  const decisions = classifyRecheckApps({
    previousPolicy,
    newPolicy,
    catalog: matching.catalog,
    apps: apps.map((a) => ({ applicationId: a.id, answers: a.answers, hasPreviousResult: latestByApp.has(a.id) })),
  });

  const toRecheck: string[] = [];
  let carriedOver = 0;
  const now = new Date();
  for (const app of apps) {
    const decision = decisions.get(app.id) ?? 'recheck';
    const prev = latestByApp.get(app.id);
    if (decision === 'recheck' || !prev) {
      toRecheck.push(app.id);
      continue;
    }
    const alsoAsks =
      decision === 'carry_over_info'
        ? evaluateRecheckApp(deps, input.lenderId, input.versionId, newPolicy, app.answers, now, matching).match.alsoAsks
        : undefined;
    const claim = await deps.runs.claimRecheckRun({ applicationId: app.id, lenderId: input.lenderId, versionId: input.versionId, asOf: now });
    if (claim.run.status !== 'completed') {
      await deps.results.upsertBatch(claim.run.id, [buildCarriedRow(prev, input.versionId, alsoAsks)]);
      await finishRecheckRun(deps, claim.run);
    }
    carriedOver += 1;
  }
  return { toRecheck, carriedOver };
}

/** Re-evaluates one batch of affected open applications against the newly published version. */
export async function recheckBatchStep(deps: RecheckDeps, input: RecheckBatchInput) {
  const [policy, matching, apps] = await Promise.all([
    deps.loadVersionPolicy(input.versionId),
    deps.loadCatalog(),
    deps.listOpenSubmitted(),
  ]);
  const byId = new Map(apps.map((a) => [a.id, a]));
  const now = new Date();
  let rechecked = 0;
  for (const appId of input.applicationIds) {
    const app = byId.get(appId);
    if (!app) continue;
    // A retried batch finds the runs it already finished and skips them, so history isn't duplicated (D-086).
    const claim = await deps.runs.claimRecheckRun({ applicationId: app.id, lenderId: input.lenderId, versionId: input.versionId, asOf: now });
    if (claim.run.status !== 'completed') {
      const { features, match } = evaluateRecheckApp(deps, input.lenderId, input.versionId, policy, app.answers, claim.run.asOf, matching);
      await deps.runs.saveFeatures(claim.run.id, features, claim.run.asOf, 1);
      await deps.results.upsertBatch(claim.run.id, [matchToResultRow(match)]);
      await finishRecheckRun(deps, claim.run);
    }
    rechecked += 1;
  }
  return { rechecked };
}

/** Fans out affected application IDs into parallel child batches. */
export async function fanOutRecheckStep(
  input: RecheckLenderInput,
  applicationIds: readonly string[],
  runBatch: (batch: RecheckBatchInput) => Promise<unknown>,
  batchSize = 10,
) {
  const batches = chunk(applicationIds, batchSize);
  const settled = await Promise.allSettled(
    batches.map((ids) => runBatch({ lenderId: input.lenderId, versionId: input.versionId, applicationIds: ids })),
  );
  return {
    total: applicationIds.length,
    batches: batches.length,
    failedBatches: settled.filter((s) => s.status === 'rejected').length,
  };
}
