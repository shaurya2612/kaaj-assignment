// Hatchet workflow definitions: ingest-policy, underwrite, and recheck-lender.
export { hatchet } from './client';
export { errorMessage } from './error-message';
export { ensureRateLimits, ingestPolicy, OPENAI_RATE_LIMIT } from './ingest-policy/workflow';
export { createIngestDeps } from './ingest-policy/create-deps';
export { restartIngestion, startIngestion, type StartDeps, type Started } from './ingest-policy/start-ingestion';
export { RETRIED_STEPS, type IngestDeps, type IngestInput, type RetriedStep } from './ingest-policy/types';

export { evaluateLenderChild, underwrite } from './underwrite/workflow';
export { createUnderwriteDeps } from './underwrite/create-deps';
export { createPolicyCache, type PolicyCache } from './underwrite/policy-cache';
export {
  refuseWhileRunning,
  startUnderwriting,
  type StartUnderwritingDeps,
  type StartUnderwritingOptions,
} from './underwrite/start-underwriting';
export { evaluateBatchStep } from './underwrite/evaluate-batch';
export { runUnderwriteInline } from './underwrite/run-inline';
export {
  deriveFeaturesStep,
  evaluateLendersStep,
  IncompleteApplicationError,
  lendersPerChild,
  missingAnswersMessage,
  rankAndPersistStep,
  validateApplicationStep,
} from './underwrite/steps';
export { chunk, errorResultRow, LENDER_ERROR_SUMMARY, matchToResultRow } from './underwrite/to-result-row';
export type {
  EvaluateBatchInput,
  FailedLender,
  LenderTarget,
  UnderwriteDeps,
  UnderwriteInput,
} from './underwrite/types';

export { recheckBatchChild, recheckLender } from './recheck-lender/workflow';
export { createRecheckDeps } from './recheck-lender/create-deps';
export { classifyRecheckApps, type OpenAppCandidate } from './recheck-lender/classify-recheck';
export { fanOutRecheckStep, planRecheckStep, recheckBatchStep } from './recheck-lender/steps';
export type { RecheckBatchInput, RecheckDecision, RecheckDeps, RecheckLenderInput } from './recheck-lender/types';

/** Everything the worker should register. */
import { ingestPolicy } from './ingest-policy/workflow';
import { recheckBatchChild, recheckLender } from './recheck-lender/workflow';
import { evaluateLenderChild, underwrite } from './underwrite/workflow';
export const allWorkflows = [ingestPolicy, underwrite, evaluateLenderChild, recheckLender, recheckBatchChild];
