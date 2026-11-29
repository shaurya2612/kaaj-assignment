/**
 * The `underwrite` Hatchet workflow (D-004): validate-application → derive-features →
 * evaluate-lenders (parallel `evaluate-lender` children with retries and Promise.allSettled) →
 * rank-and-persist, plus an on-failure handler. Concurrency is 1 per applicationId (CANCEL_IN_PROGRESS).
 */
import { ConcurrencyLimitStrategy, NonRetryableError } from '@hatchet-dev/typescript-sdk/v1';
import { createDb } from '@lender-match/db';
import { hatchet } from '../client';
import { errorMessage } from '../error-message';
import { createUnderwriteDeps } from './create-deps';
import { evaluateBatchStep } from './evaluate-batch';
import {
  deriveFeaturesStep,
  evaluateLendersStep,
  IncompleteApplicationError,
  rankAndPersistStep,
  validateApplicationStep,
} from './steps';
import type { EvaluateBatchInput, UnderwriteDeps, UnderwriteInput } from './types';

let deps: UnderwriteDeps | undefined;
const getDeps = () => (deps ??= createUnderwriteDeps(createDb().db));

export const evaluateLenderChild = hatchet.task({
  name: 'evaluate-lender',
  retries: 3,
  backoff: { factor: 2, maxSeconds: 4 },
  executionTimeout: '30s',
  fn: async (input: EvaluateBatchInput, ctx) => evaluateBatchStep(getDeps(), input, ctx.retryCount()),
});

export const underwrite = hatchet.workflow<UnderwriteInput>({
  name: 'underwrite',
  concurrency: {
    expression: 'input.applicationId',
    maxRuns: 1,
    limitStrategy: ConcurrencyLimitStrategy.CANCEL_IN_PROGRESS,
  },
});

const validateApplication = underwrite.task({
  name: 'validate-application',
  retries: 0,
  fn: async (input) => {
    try {
      return await validateApplicationStep(getDeps(), input);
    } catch (err) {
      throw err instanceof IncompleteApplicationError ? new NonRetryableError(err.message) : err;
    }
  },
});

const deriveFeaturesTask = underwrite.task({
  name: 'derive-features',
  parents: [validateApplication],
  retries: 2,
  backoff: { factor: 2, maxSeconds: 5 },
  fn: async (input) => deriveFeaturesStep(getDeps(), input),
});

const evaluateLenders = underwrite.task({
  name: 'evaluate-lenders',
  parents: [deriveFeaturesTask],
  retries: 0,
  fn: async (input, ctx) => {
    const { targets } = await ctx.parentOutput(deriveFeaturesTask);
    return evaluateLendersStep(input, targets, (batch) => evaluateLenderChild.run(batch));
  },
});

underwrite.task({
  name: 'rank-and-persist',
  parents: [evaluateLenders],
  retries: 2,
  backoff: { factor: 2, maxSeconds: 5 },
  fn: async (input, ctx) => {
    const { failed } = await ctx.parentOutput(evaluateLenders);
    return rankAndPersistStep(getDeps(), input, failed);
  },
});

underwrite.onFailure({
  name: 'mark-underwrite-failed',
  fn: async (input, ctx) => {
    const errors = Object.entries(ctx.errors()).map(([, e]) => errorMessage(e));
    await getDeps().runs.setStatus(input.runId, 'failed', { error: errors.join('\n') || 'underwriting failed' });
    return { marked: true };
  },
});
