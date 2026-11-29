/** Shared helpers for building carried-over rows and evaluating one application during policy rechecks. */
import { deriveFeatures, evaluatePolicy, toNested, type InfoNote, type Policy } from '@lender-match/core';
import type { LatestLenderResultRow, MatchingCatalog, NewMatchResultRow } from '@lender-match/db';
import type { RecheckDeps } from './types';

export function buildCarriedRow(
  prev: LatestLenderResultRow,
  newVersionId: string,
  alsoAsksOverride?: InfoNote[],
): NewMatchResultRow {
  return {
    lenderId: prev.lenderId,
    policyVersionId: newVersionId,
    status: prev.status,
    eligible: prev.eligible,
    summary: prev.summary,
    bestProgramKey: prev.bestProgramKey,
    bestConfirmed: prev.bestConfirmed,
    pendingProgramKey: prev.pendingProgramKey,
    pendingBetter: prev.pendingBetter,
    fitScore: prev.fitScore,
    provisional: prev.provisional,
    criteria: prev.criteria,
    missingFields: prev.missingFields,
    alsoAsks: alsoAsksOverride ?? prev.alsoAsks,
    alsoNoted: prev.alsoNoted,
    carriedFromVersionId: prev.policyVersionId,
    error: prev.error,
  };
}

export function evaluateRecheckApp(
  deps: RecheckDeps,
  lenderId: string,
  versionId: string,
  policy: Policy,
  answers: Record<string, unknown>,
  asOf: Date,
  matching: MatchingCatalog,
) {
  const features = deriveFeatures(answers, asOf, matching.taxonomy);
  const compiled = deps.compilePolicy(versionId, policy);
  const match = evaluatePolicy({
    lenderId,
    policyVersionId: versionId,
    policy,
    answers,
    features,
    nested: toNested(features),
    compiled: compiled.expressions,
    taxonomyIndex: deps.taxonomyIndex(matching.taxonomy),
    asOf,
    taxonomy: matching.taxonomy,
    catalog: matching.catalog,
  });
  return { features, match };
}
