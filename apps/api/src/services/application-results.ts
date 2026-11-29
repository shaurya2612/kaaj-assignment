/** Assembles ranked application results (with policy-change history and next questions). */
import {
  deriveFeatures,
  rankNextQuestions,
  type LenderMatch,
  type MatchResultStatus,
} from '@lender-match/core';
import {
  createApplicationRepo,
  createMatchResultRepo,
  createRunRepo,
  loadMatchingCatalog,
  loadPublishedPolicies,
  type Database,
} from '@lender-match/db';

const STATUS_ORDER: Record<MatchResultStatus, number> = {
  eligible: 0,
  needs_info: 1,
  ineligible: 2,
  error: 3,
};

/** Returns ranked latest results per lender, earlier historical results, and ranked follow-up questions. */
export async function buildApplicationResults(db: Database, applicationId: string) {
  const [app, latestRun, stored, matching, published] = await Promise.all([
    createApplicationRepo(db).get(applicationId),
    createRunRepo(db).latestForApplication(applicationId),
    createMatchResultRepo(db).latestForApplication(applicationId),
    loadMatchingCatalog(db),
    loadPublishedPolicies(db),
  ]);

  const historyByLender = new Map<string, typeof stored.history>();
  for (const h of stored.history) {
    historyByLender.set(h.result.lenderId, [...(historyByLender.get(h.result.lenderId) ?? []), h]);
  }

  const results = stored.latest
    .map((row) => {
      const earlier = (historyByLender.get(row.result.lenderId) ?? []).map((h) => ({
        runId: h.result.runId,
        runKind: h.runKind,
        runAsOf: h.runAsOf,
        policyVersionId: h.result.policyVersionId,
        policyPublishedAt: h.publishedAt,
        status: h.result.status,
        eligible: h.result.eligible,
        summary: h.result.summary,
        bestConfirmed: h.result.bestConfirmed,
        pendingBetter: h.result.pendingBetter,
        fitScore: h.result.fitScore,
        provisional: h.result.provisional,
        createdAt: h.result.createdAt,
      }));
      return {
        ...row.result,
        lenderName: row.lenderName,
        lenderSlug: row.lenderSlug,
        runKind: row.runKind,
        runAsOf: row.runAsOf,
        policyPublishedAt: row.publishedAt,
        updatedAfterPolicyChange: row.runKind === 'recheck' && !row.result.carriedFromVersionId && earlier.length > 0,
        earlierResults: earlier,
      };
    })
    .sort(
      (a, b) =>
        STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
        b.fitScore - a.fitScore ||
        a.lenderName.localeCompare(b.lenderName),
    );

  const features = deriveFeatures(app.answers, latestRun?.asOf ?? new Date(), matching.taxonomy);
  const rankable: LenderMatch[] = results
    .filter((r): r is typeof r & { status: 'eligible' | 'needs_info' | 'ineligible' } => r.status !== 'error')
    .map((r) => ({
      lenderId: r.lenderId,
      lenderName: r.lenderName,
      policyVersionId: r.policyVersionId,
      status: r.status,
      eligible: r.eligible,
      summary: r.summary,
      bestConfirmed: r.bestConfirmed,
      pendingBetter: r.pendingBetter,
      fitScore: r.fitScore,
      provisional: r.provisional,
      criteria: r.criteria,
      missingFields: r.missingFields,
      alsoAsks: r.alsoAsks,
      alsoNoted: r.alsoNoted,
    }));

  const fieldByKey = new Map(matching.catalog.map((f) => [f.key, f]));
  const nextQuestions = rankNextQuestions({
    matches: rankable,
    policies: published.map((p) => ({ lenderId: p.lenderId, policy: p.policy })),
    features,
    catalog: matching.catalog,
    taxonomy: matching.taxonomy,
  }).map((q) => ({ ...q, definition: fieldByKey.get(q.field) ?? null }));

  return { applicationId: app.id, businessId: app.businessId, status: app.status, latestRun, results, nextQuestions };
}
