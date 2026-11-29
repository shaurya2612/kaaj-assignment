/**
 * Runs the `underwrite` steps in this process, in the order Hatchet runs them, without the engine.
 * Used by the demo seed and the end-to-end test, so both exercise the same step code (D-091).
 * Children run in parallel once each, without Hatchet's retries.
 */
import { errorMessage } from '../error-message';
import { evaluateBatchStep } from './evaluate-batch';
import { deriveFeaturesStep, evaluateLendersStep, rankAndPersistStep, validateApplicationStep } from './steps';
import type { UnderwriteDeps, UnderwriteInput } from './types';

export async function runUnderwriteInline(deps: UnderwriteDeps, input: UnderwriteInput) {
  try {
    await validateApplicationStep(deps, input);
    const { targets } = await deriveFeaturesStep(deps, input);
    const { failed } = await evaluateLendersStep(input, targets, (batch) => evaluateBatchStep(deps, batch, 0));
    return await rankAndPersistStep(deps, input, failed);
  } catch (err) {
    // Same as the workflow's on-failure handler: the run says what went wrong.
    await deps.runs.setStatus(input.runId, 'failed', { error: errorMessage(err) });
    throw err;
  }
}
