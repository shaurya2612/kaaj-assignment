/**
 * Triggers spike-fanout scenarios against a running worker and prints what happened.
 * Usage: pnpm spike:run [happy|bad-input|broken-child]
 */
import { hatchet, spikeFanout, type SpikeInput } from '../index';

const scenarios: Record<string, SpikeInput> = {
  // 5 children; child 2 fails once and is retried.
  happy: { key: 'demo-happy', items: 5, flakyItem: 2, brokenItem: null },
  // validate throws NonRetryableError: no retries, onFailure runs.
  'bad-input': { key: 'demo-bad', items: 0, flakyItem: -1, brokenItem: null },
  // child 3 fails all 3 attempts; the others still succeed.
  'broken-child': { key: 'demo-broken', items: 5, flakyItem: 1, brokenItem: 3 },
};

const name = process.argv[2] ?? 'happy';
const input = scenarios[name];
if (!input) {
  console.error(`Unknown scenario "${name}". Choose one of: ${Object.keys(scenarios).join(', ')}`);
  process.exit(1);
}

const started = Date.now();
const ref = await spikeFanout.runNoWait(input);
const runId = await ref.getWorkflowRunId();
console.log(`[${name}] started run ${runId} (returned in ${Date.now() - started} ms)`);
console.log(`dashboard: http://localhost:8888 (Runs → ${runId})`);

try {
  const output = await ref.output;
  // Gotcha: `ref.output` also resolves for a CANCELLED run, so ask the engine for the real status.
  const { run } = await hatchet.runs.get(runId);
  console.log(`[${name}] ${run.status} after ${Date.now() - started} ms:`);
  console.log(JSON.stringify(output, null, 2));
} catch (err) {
  console.log(`[${name}] FAILED after ${Date.now() - started} ms: ${errorMessage(err)}`);
}
process.exit(0);

/** Hatchet passes task errors as a JSON string `{ message, stack }`; show just the message. */
function errorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    return (JSON.parse(raw) as { message?: string }).message ?? raw;
  } catch {
    return raw;
  }
}
