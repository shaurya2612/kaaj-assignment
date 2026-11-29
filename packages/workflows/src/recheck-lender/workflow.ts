/**
 * The `recheck-lender` Hatchet workflow: triggered whenever a lender publishes a new policy version.
 * Carries over unaffected open applications and fans out affected ones in parallel batches with retries.
 */
import { ConcurrencyLimitStrategy } from '@hatchet-dev/typescript-sdk/v1';
import { createDb } from '@lender-match/db';
import { hatchet } from '../client';
import { createRecheckDeps } from './create-deps';
import { fanOutRecheckStep, planRecheckStep, recheckBatchStep } from './steps';
import type { RecheckBatchInput, RecheckDeps, RecheckLenderInput } from './types';

let deps: RecheckDeps | undefined;
const getDeps = () => (deps ??= createRecheckDeps(createDb().db));

export const recheckBatchChild = hatchet.task({
  name: 'recheck-lender-batch',
  retries: 3,
  backoff: { factor: 2, maxSeconds: 4 },
  executionTimeout: '1m',
  fn: async (input: RecheckBatchInput) => recheckBatchStep(getDeps(), input),
});

export const recheckLender = hatchet.workflow<RecheckLenderInput>({
  name: 'recheck-lender',
  concurrency: {
    expression: 'input.lenderId',
    maxRuns: 1,
    limitStrategy: ConcurrencyLimitStrategy.GROUP_ROUND_ROBIN,
  },
});

const planRecheck = recheckLender.task({
  name: 'plan-recheck',
  retries: 2,
  backoff: { factor: 2, maxSeconds: 5 },
  fn: async (input) => planRecheckStep(getDeps(), input),
});

recheckLender.task({
  name: 'run-recheck-batches',
  parents: [planRecheck],
  retries: 0,
  fn: async (input, ctx) => {
    const { toRecheck } = await ctx.parentOutput(planRecheck);
    return fanOutRecheckStep(input, toRecheck, (batch) => recheckBatchChild.run(batch));
  },
});
