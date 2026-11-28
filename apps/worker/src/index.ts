/**
 * Hatchet worker process: connects to the engine over gRPC, registers every workflow
 * from @lender-match/workflows, and runs the tasks the engine assigns to it.
 */
import { allWorkflows, hatchet } from '@lender-match/workflows';

const worker = await hatchet.worker('lender-match-worker', {
  workflows: allWorkflows,
  slots: 20,
});

await worker.start();
