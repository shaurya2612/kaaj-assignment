/** Production dependencies for `recheck-lender`: Postgres repos and a per-worker compiled-policy cache. */
import { compilePolicy, type CompiledPolicy } from '@lender-match/core';
import {
  createMatchResultRepo,
  createRunRepo,
  listLatestResultsForLender,
  listOpenSubmittedApplications,
  loadMatchingCatalog,
  loadVersion,
  toPortablePolicy,
  type Database,
} from '@lender-match/db';
import { createPolicyCache } from '../underwrite/policy-cache';
import type { RecheckDeps } from './types';

export function createRecheckDeps(db: Database): RecheckDeps {
  const cache = createPolicyCache();
  const byVersion = new Map<string, CompiledPolicy>();
  return {
    runs: createRunRepo(db),
    results: createMatchResultRepo(db),
    loadCatalog: () => loadMatchingCatalog(db),
    loadVersionPolicy: async (versionId) => toPortablePolicy(await loadVersion(db, versionId)),
    listOpenSubmitted: () => listOpenSubmittedApplications(db),
    listLatestResults: (lenderId) => listLatestResultsForLender(db, lenderId),
    compilePolicy: (versionId, policy) => {
      const hit = byVersion.get(versionId);
      if (hit) return hit;
      const compiled = compilePolicy(policy);
      byVersion.set(versionId, compiled);
      return compiled;
    },
    taxonomyIndex: (taxonomy) => cache.taxonomyIndex(taxonomy),
  };
}
