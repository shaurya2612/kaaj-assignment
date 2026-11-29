/** Assembles an application's results page: lender cards, whether a check is running, and next questions. */
import { answersChangedSince, deriveFeatures, rankNextQuestions } from '@lender-match/core';
import {
  createApplicationRepo,
  createMatchResultRepo,
  createRunRepo,
  loadMatchingCatalog,
  loadPublishedPolicies,
  type Database,
} from '@lender-match/db';
import { lenderCards, lendersNeedingPolicy, toLenderMatches } from './result-rows';

/**
 * Results come from finished runs only (D-086). While a newer check runs, `checking` is set and the
 * last finished results stay on screen. `answersChangedSinceCheck` lists answers edited after the
 * check those results came from. Viewing loads no policy, except for lenders with a better pending tier.
 */
export async function buildApplicationResults(db: Database, applicationId: string) {
  const runs = createRunRepo(db);
  const [app, latestRun, openRun, checked, stored, matching] = await Promise.all([
    createApplicationRepo(db).get(applicationId),
    runs.latestForApplication(applicationId),
    runs.openRun(applicationId),
    runs.latestCheckedSnapshot(applicationId),
    createMatchResultRepo(db).latestForApplication(applicationId),
    loadMatchingCatalog(db),
  ]);

  const results = lenderCards(stored);
  const matches = toLenderMatches(results);
  const needPolicy = lendersNeedingPolicy(matches);
  const policies = needPolicy.length ? await loadPublishedPolicies(db, needPolicy) : [];

  const features = deriveFeatures(app.answers, checked?.asOf ?? new Date(), matching.taxonomy);
  const fieldByKey = new Map(matching.catalog.map((f) => [f.key, f]));
  const nextQuestions = rankNextQuestions({
    matches,
    policies: policies.map((p) => ({ lenderId: p.lenderId, policy: p.policy })),
    features,
    catalog: matching.catalog,
    taxonomy: matching.taxonomy,
  }).map((q) => ({ ...q, definition: fieldByKey.get(q.field) ?? null }));

  const answersChangedSinceCheck = checked?.features ? answersChangedSince(app.answers, checked.features, matching.catalog) : [];

  return {
    applicationId: app.id,
    businessId: app.businessId,
    status: app.status,
    latestRun,
    checking: openRun ? { runId: openRun.id, status: openRun.status, completedLenders: openRun.completedLenders, totalLenders: openRun.totalLenders } : null,
    answersChangedSinceCheck,
    results,
    nextQuestions,
  };
}
