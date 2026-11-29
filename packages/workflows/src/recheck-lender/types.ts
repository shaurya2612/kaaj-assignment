/** Input types and injected dependencies for the `recheck-lender` workflow triggered on policy publish. */
import type { CompiledPolicy, Policy, TaxonomyIndex } from '@lender-match/core';
import type {
  LatestLenderResultRow,
  MatchingCatalog,
  MatchResultRepo,
  OpenSubmittedApp,
  RunRepo,
} from '@lender-match/db';

export type RecheckLenderInput = {
  lenderId: string;
  versionId: string;
  previousVersionId: string | null;
};

export type RecheckBatchInput = {
  lenderId: string;
  versionId: string;
  applicationIds: string[];
};

export type RecheckDecision = 'recheck' | 'carry_over' | 'carry_over_info';

export type RecheckDeps = {
  runs: Pick<RunRepo, 'claimRecheckRun' | 'saveFeatures' | 'setStatus' | 'incrementCompleted'>;
  results: Pick<MatchResultRepo, 'upsertBatch'>;
  loadCatalog(): Promise<MatchingCatalog>;
  loadVersionPolicy(versionId: string): Promise<Policy>;
  listOpenSubmitted(): Promise<OpenSubmittedApp[]>;
  listLatestResults(lenderId: string): Promise<Map<string, LatestLenderResultRow>>;
  compilePolicy(versionId: string, policy: Policy): CompiledPolicy;
  taxonomyIndex(taxonomy: MatchingCatalog['taxonomy']): TaxonomyIndex;
};
