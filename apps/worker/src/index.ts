/**
 * Hatchet worker process: connects to the engine over gRPC, registers every workflow
 * from @lender-match/workflows, and runs the tasks the engine assigns to it.
 */
import { allWorkflows, ensureRateLimits, hatchet } from '@lender-match/workflows';

await ensureRateLimits(hatchet);
const worker = await hatchet.worker('lender-match-worker', {
  workflows: allWorkflows,
  slots: 20,
});

await worker.start();
