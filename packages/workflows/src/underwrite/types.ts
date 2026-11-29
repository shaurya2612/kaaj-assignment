/** Input shapes and injected dependencies for the `underwrite` Hatchet workflow (D-004). */
import type { CompiledPolicy, TaxonomyIndex } from '@lender-match/core';
import type {
  ApplicationRepo,
  MatchingCatalog,
  MatchResultRepo,
  PublishedPolicyRecord,
  RunRepo,
} from '@lender-match/db';

export type UnderwriteInput = {
  runId: string;
  applicationId: string;
  /** Optional lender UUID list for scoped follow-up or policy-update re-checks. */
  lenderIds?: string[] | null;
  /** Lender slug or id that fails its first attempt (retryCount === 0) to demonstrate retries. */
  failOnceLender?: string | null;
  /** Lender slug or id that fails every attempt to demonstrate partial-failure isolation. */
  alwaysFailLender?: string | null;
};

export type LenderTarget = {
  lenderId: string;
  policyVersionId: string;
  lenderSlug: string;
};

export type EvaluateBatchInput = {
  runId: string;
  applicationId: string;
  lenderIds: string[];
  failOnceLender?: string | null;
  alwaysFailLender?: string | null;
};

export type FailedLender = {
  lenderId: string;
  policyVersionId: string;
  error: string;
};

export type UnderwriteDeps = {
  runs: Pick<RunRepo, 'get' | 'setStatus' | 'saveFeatures' | 'incrementCompleted'>;
  results: Pick<MatchResultRepo, 'upsertBatch'>;
  applications: Pick<ApplicationRepo, 'get'>;
  loadCatalog(): Promise<MatchingCatalog>;
  loadPublishedPolicies(lenderIds?: readonly string[]): Promise<PublishedPolicyRecord[]>;
  compilePolicy(record: PublishedPolicyRecord): CompiledPolicy;
  taxonomyIndex(taxonomy: MatchingCatalog['taxonomy']): TaxonomyIndex;
};
