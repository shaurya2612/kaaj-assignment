/** Production dependencies for `underwrite`: Postgres repos plus a per-worker compiled-policy cache. */
import {
  createApplicationRepo,
  createMatchResultRepo,
  createRunRepo,
  loadMatchingCatalog,
  loadPublishedPolicies,
  type Database,
} from '@lender-match/db';
import { createPolicyCache } from './policy-cache';
import type { UnderwriteDeps } from './types';

export function createUnderwriteDeps(db: Database): UnderwriteDeps {
  const cache = createPolicyCache();
  return {
    runs: createRunRepo(db),
    results: createMatchResultRepo(db),
    applications: createApplicationRepo(db),
    loadCatalog: () => loadMatchingCatalog(db),
    loadPublishedPolicies: (lenderIds) => loadPublishedPolicies(db, lenderIds),
    compilePolicy: (record) => cache.compile(record),
    taxonomyIndex: (taxonomy) => cache.taxonomyIndex(taxonomy),
  };
}
