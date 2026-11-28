/**
 * Throwaway workflow that proves the SDK calls we rely on before building real workflows.
 * Exercises: a DAG with parents, NonRetryableError, per-child retries with backoff, child fan-out,
 * Promise.allSettled so one failing child doesn't sink the run, a concurrency key, and onFailure.
 * Delete once the real policy-ingestion workflow exists.
 */
import { ConcurrencyLimitStrategy, NonRetryableError } from '@hatchet-dev/typescript-sdk/v1';
import { hatchet } from '../client';

export type SpikeInput = {
  /** Groups runs for the concurrency key (like applicationId later). */
  key: string;
  /** How many children to fan out to (like one per lender later). */
  items: number;
  /** This child throws on its first attempt, then succeeds, which shows a retry. */
  flakyItem: number;
  /** This child always throws, which shows a child failing after all its retries. */
  brokenItem: number | null;
};

type ChildInput = { item: number; flakyItem: number; brokenItem: number | null };

export const spikeChild = hatchet.task({
  name: 'spike-child',
  retries: 2,
  backoff: { factor: 2, maxSeconds: 4 },
  executionTimeout: '30s',
  fn: async (input: ChildInput, ctx) => {
    const attempt = ctx.retryCount();
    ctx.logger.info(`item ${input.item}, attempt ${attempt}`);
    if (input.item === input.brokenItem) {
      throw new Error(`item ${input.item} is permanently broken`);
    }
    if (input.item === input.flakyItem && attempt === 0) {
      throw new Error(`item ${input.item} failed on its first attempt (should be retried)`);
    }
    return { item: input.item, doubled: input.item * 2, attempts: attempt + 1 };
  },
});

export const spikeFanout = hatchet.workflow<SpikeInput>({
  name: 'spike-fanout',
  concurrency: {
    expression: 'input.key',
    maxRuns: 1,
    limitStrategy: ConcurrencyLimitStrategy.CANCEL_IN_PROGRESS,
  },
});

const validate = spikeFanout.task({
  name: 'validate',
  retries: 0,
  fn: async (input) => {
    if (input.items < 1) {
      // Bad input: retrying can't help, so fail immediately.
      throw new NonRetryableError(`items must be at least 1, got ${input.items}`);
    }
    return { itemIds: Array.from({ length: input.items }, (_, i) => i) };
  },
});

const fanOut = spikeFanout.task({
  name: 'fan-out',
  parents: [validate],
  fn: async (input, ctx) => {
    const { itemIds } = await ctx.parentOutput(validate);
    const settled = await Promise.allSettled(
      itemIds.map((item) =>
        spikeChild.run({ item, flakyItem: input.flakyItem, brokenItem: input.brokenItem }),
      ),
    );
    return {
      results: settled.map((s, i) =>
        s.status === 'fulfilled'
          ? { item: itemIds[i]!, ok: true as const, value: s.value }
          : { item: itemIds[i]!, ok: false as const, error: errorMessage(s.reason) },
      ),
    };
  },
});

spikeFanout.task({
  name: 'summarize',
  parents: [fanOut],
  fn: async (_input, ctx) => {
    const { results } = await ctx.parentOutput(fanOut);
    return {
      succeeded: results.filter((r) => r.ok).length,
      failed: results.filter((r) => !r.ok).map((r) => r.item),
    };
  },
});

spikeFanout.onFailure({
  name: 'on-failure',
  fn: async (_input, ctx) => {
    ctx.logger.info(`run ${ctx.workflowRunId()} failed`, { errors: ctx.errors() });
    return { handled: true };
  },
});

/** Hatchet rejects a failed child with a JSON string `{ message, stack }`; keep just the message. */
function errorMessage(reason: unknown): string {
  const raw = reason instanceof Error ? reason.message : String(reason);
  try {
    return (JSON.parse(raw) as { message?: string }).message ?? raw;
  } catch {
    return raw;
  }
}
