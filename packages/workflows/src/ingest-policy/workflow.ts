/**
 * The ingest-policy workflow on Hatchet (D-004, D-049): extract-text → llm-extract → validate-draft →
 * read-back → save-draft-version, plus an on-failure task that marks the extraction run failed.
 * Retries and timeouts are per step; both model steps share the `openai` rate limit. One run per
 * document at a time; a second waits its turn.
 */
import { ConcurrencyLimitStrategy, NonRetryableError, RateLimitDuration, type HatchetClient } from '@hatchet-dev/typescript-sdk/v1';
import { createDb } from '@lender-match/db';
import { hatchet } from '../client';
import { errorMessage } from '../error-message';
import { createIngestDeps } from './create-deps';
import { extractTextStep, InvalidExtractionError, llmExtractStep, readBackStep, saveDraftStep, validateStep } from './steps';
import { failOnce } from './fail-once';
import type { IngestDeps, IngestInput } from './types';

/** Model calls started per minute, across all workers (D-049). */
export const OPENAI_RATE_LIMIT = { key: 'openai', limit: 10, duration: RateLimitDuration.MINUTE };
const usesOpenAI = [{ staticKey: OPENAI_RATE_LIMIT.key, units: 1 }];
const READ_BACK_RETRIES = 3;

let deps: IngestDeps | undefined;
const getDeps = () => (deps ??= createIngestDeps(createDb().db));

/** Creates or updates the rate limit the model steps use. Called when the worker starts. */
export const ensureRateLimits = (client: HatchetClient) => client.ratelimits.upsert(OPENAI_RATE_LIMIT);

export const ingestPolicy = hatchet.workflow<IngestInput>({
  name: 'ingest-policy',
  concurrency: { expression: 'input.documentId', maxRuns: 1, limitStrategy: ConcurrencyLimitStrategy.GROUP_ROUND_ROBIN },
});

const extractText = ingestPolicy.task({
  name: 'extract-text',
  retries: 2,
  backoff: { factor: 2, maxSeconds: 10 },
  executionTimeout: '1m',
  fn: async (input, ctx) => {
    failOnce(input, 'extract-text', ctx.retryCount());
    return extractTextStep(getDeps(), input);
  },
});

const llmExtract = ingestPolicy.task({
  name: 'llm-extract',
  parents: [extractText],
  retries: 4,
  backoff: { factor: 2, maxSeconds: 60 },
  executionTimeout: '5m',
  rateLimits: usesOpenAI,
  fn: async (input, ctx) => {
    failOnce(input, 'llm-extract', ctx.retryCount());
    return llmExtractStep(getDeps(), input);
  },
});

const validateDraft = ingestPolicy.task({
  name: 'validate-draft',
  parents: [llmExtract],
  retries: 0,
  fn: async (input) => {
    try {
      return await validateStep(getDeps(), input);
    } catch (err) {
      throw err instanceof InvalidExtractionError ? new NonRetryableError(err.message) : err;
    }
  },
});

const readBack = ingestPolicy.task({
  name: 'read-back',
  parents: [validateDraft],
  retries: READ_BACK_RETRIES,
  backoff: { factor: 2, maxSeconds: 30 },
  executionTimeout: '2m',
  rateLimits: usesOpenAI,
  fn: async (input, ctx) => {
    failOnce(input, 'read-back', ctx.retryCount());
    return readBackStep(getDeps(), input, ctx.retryCount() >= READ_BACK_RETRIES);
  },
});

ingestPolicy.task({
  name: 'save-draft-version',
  parents: [readBack],
  retries: 2,
  backoff: { factor: 2, maxSeconds: 10 },
  fn: async (input) => saveDraftStep(getDeps(), input),
});

ingestPolicy.onFailure({
  name: 'mark-run-failed',
  fn: async (input, ctx) => {
    const errors = Object.entries(ctx.errors()).map(([task, e]) => `${task}: ${errorMessage(e)}`);
    await getDeps().runs.fail(input.extractionRunId, errors.join('\n') || 'the workflow failed');
    return { marked: true };
  },
});
