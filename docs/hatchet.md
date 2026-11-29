# Hatchet: how we use it

Verified on 2026-11-28 against `@hatchet-dev/typescript-sdk` **1.49.1** and Hatchet Lite **v0.120.24**, first with a throwaway test workflow and then with `ingest-policy`. Design rationale is in DECISIONS.md D-004 and D-049.

## Running it locally

```sh
pnpm infra:up          # Postgres + Hatchet Lite
pnpm hatchet:token     # writes HATCHET_CLIENT_TOKEN into .env
pnpm worker            # starts the worker (tsx watch, reloads on code changes)
pnpm ingest packages/ingestion/test/fixtures/cedar-medical/policy.pdf --fail-once llm-extract
```

Dashboard: http://localhost:8888. The worker reads `HATCHET_CLIENT_TOKEN`, `HATCHET_CLIENT_HOST_PORT` and `HATCHET_CLIENT_TLS_STRATEGY=none` from `.env`.

## Who does what

- **Engine** (the `hatchet-lite` container): stores runs, decides which task is ready, hands tasks to workers, records outputs, and applies retries, timeouts and concurrency limits. It never runs our code.
- **Worker** (`apps/worker`): a long-running Node process. It connects over gRPC, registers the workflows in `allWorkflows`, and runs the task functions the engine assigns, up to `slots` at once.
- **Caller** (the API, or a script): starts runs with `runNoWait`, then reads status from our own database. Using the Hatchet API for status is fine for scripts.

## SDK calls we rely on (all verified)

| Need | Call |
|---|---|
| Client | `HatchetClient.init()` from `@hatchet-dev/typescript-sdk/v1` (config from env) |
| Standalone task (also usable as a child) | `hatchet.task({ name, retries, backoff, executionTimeout, fn: async (input: T, ctx) => ... })` |
| Workflow with several tasks | `const wf = hatchet.workflow<Input>({ name, concurrency? })`, then `wf.task({ name, parents: [otherTask], fn })` |
| Read a parent's output | `await ctx.parentOutput(parentTask)` (typed) |
| Retries with backoff | `retries: 3, backoff: { factor: 2, maxSeconds: 30 }` |
| Fail without retrying | `throw new NonRetryableError('...')` (exported from `.../v1`) |
| Fan out to children | Call `childTask.run(input)` **inside** a task: it becomes a child run automatically. Use `Promise.allSettled` so one failing child doesn't fail the parent. |
| On-failure handler | `wf.onFailure({ name, fn: async (input, ctx) => ... })`, with `ctx.errors()` giving errors by task |
| One run per key | `concurrency: { expression: 'input.applicationId', maxRuns: 1, limitStrategy: ConcurrencyLimitStrategy.CANCEL_IN_PROGRESS }` |
| Which attempt this is | `ctx.retryCount()`: 0 on the first attempt |
| Start without waiting | `const ref = await wf.runNoWait(input); const runId = await ref.getWorkflowRunId();` |
| Real run status | `(await hatchet.runs.get(runId)).run.status`: `COMPLETED`, `FAILED`, `CANCELLED`, ... |
| Worker | `await (await hatchet.worker(name, { workflows, slots })).start()` |
| Rate limits (for LLM calls in policy ingestion) | `hatchet.ratelimits.upsert({ key, limit, duration: RateLimitDuration.MINUTE })`, plus `rateLimits: [{ staticKey: key, units: 1 }]` on the task |

## Gotchas found while testing

1. **`ref.output` resolves even for a cancelled run.** Never treat "output arrived" as success: check `hatchet.runs.get(runId)` or, in the app, our own status table.
2. **A failed child rejects with a JSON string** `{"message": ..., "stack": ...}`, not an `Error` with a clean message. Parse it before storing or showing it (`errorMessage()` in `packages/workflows`).
3. **The workflow's output is an object keyed by task name**, for example `{ validate: ..., "fan-out": ..., summarize: ... }`. It also includes `"on-failure-task": { skipped: true }` on successful runs, and the dashboard shows that handler as `COMPLETED`.
4. **A worker started with `pnpm --filter @lender-match/worker start` doesn't reload.** Use `pnpm worker` (watch mode) during development, or restart after changing workflow code.
5. **Backoff gaps measured:** with `factor: 2, maxSeconds: 4`, the three attempts started at about +0s, +3s and +8s. Retries add real latency, so keep `maxSeconds` low for anything a user is waiting on.
6. **The SDK depends on Zod 4.** Use Zod 4 in our packages too, so only one copy is installed.
7. **Tokens belong to one tenant.** Workers and runs only appear under the tenant whose token the worker uses. `pnpm hatchet:token` uses Hatchet Lite's built-in "Default" tenant, which belongs to the `admin@example.com` login. If you sign up your own dashboard account and create a tenant, run `pnpm hatchet:token <tenant-id>` (the id is in the dashboard URL) and restart the worker.
8. **Triggering from the dashboard:** open Workflows → `ingest-policy` → **Trigger Workflow**, paste JSON input such as `{"extractionRunId": "…", "documentId": "…", "failOnce": "llm-extract"}` (IDs of an existing run), then Submit. Normally runs start from `pnpm ingest` or the API.
9. **Never return `{ skipped: true }` from a task.** Hatchet reads that output as "this task was skipped" and skips every task after it, while the run still shows `COMPLETED`. Name the field something else (`reusedSavedOutput`).

## Observed timings (local)

The first four rows are from the throwaway test workflow (since deleted); the rest are `ingest-policy`.

| Scenario | Result |
|---|---|
| `happy`: 5 children, 1 flaky | `COMPLETED`; the flaky child shows `attempts: 2` |
| `bad-input`: `NonRetryableError` in the first task | `FAILED` in about 110 ms, no retries; on-failure handler ran; later tasks `CANCELLED` |
| `broken-child`: 1 child always throws | Parent `COMPLETED` in about 8 s; the broken child ran 3 times, the other 4 succeeded |
| Two `happy` runs with the same key, 1 s apart | First run `CANCELLED`, second `COMPLETED` |
| `ingest-policy` on a 2-page PDF, `--fail-once llm-extract` | `COMPLETED` in 68 s; `llm-extract` shows `attempts: 2` (57 s including the retry); read-back 6 s; the other steps under 0.2 s |
| The same run started again | `COMPLETED` in 7 s; the saved model output and verdicts are reused and the existing draft returned |
| A run whose document doesn't exist | `extract-text` runs 3 times, then the run is `FAILED` in 7.6 s and the on-failure task marks our extraction run failed with the reason |

Starting a run (`runNoWait`) returns in 35–60 ms.

## `underwrite` and `recheck-lender` workflows

- **`underwrite`** (`packages/workflows/src/underwrite/`):
  - **Concurrency:** one run per `input.applicationId` with `CANCEL_IN_PROGRESS`, so editing and re-submitting a loan request cancels the in-flight run. A scoped follow-up run is refused (409) while another run is unfinished, rather than cancelling it (D-086). Results are read from `completed` runs only.
  - **Steps:**
    1. `validate-application` (0 retries): checks required core fields in play; throws `NonRetryableError` if incomplete so the run fails immediately with the missing field messages.
    2. `derive-features` (2 retries): computes derived features once as of `as_of`, saves the snapshot and `total_lenders` on `underwriting_runs`, and resolves the published lender targets (all published lenders, or scoped `lenderIds`).
    3. `evaluate-lenders`: splits targets into batches of `LENDERS_PER_CHILD` (default `1`) and fans out `evaluate-lender` child tasks in parallel via `Promise.allSettled`. Each child retries up to 3 times (`factor: 2, maxSeconds: 4`), uses a per-worker precompiled policy cache keyed by `policy_version_id`, upserts its batch on `(run_id, lender_id)`, and increments `completed_lenders` for live progress. Optional `failOnceLender` and `alwaysFailLender` inputs demonstrate retries and partial-failure isolation in the Hatchet dashboard.
    4. `rank-and-persist` (2 retries): persists `status: 'error'` rows (`"We couldn't check this lender right now. Try again."`) for any exhausted child without failing the remaining lenders, then marks the run `completed`.
  - **`onFailure`:** marks the run `failed` with the cleaned error message.
- **`recheck-lender`** (`packages/workflows/src/recheck-lender/`):
  - Triggered by `POST /versions/:id/publish` with `{ lenderId, versionId, previousVersionId }`.
  - Uses `diffPolicies` (D-048) to classify open submitted applications: carries over unaffected applications (recording `carried_from_version_id`, and refreshing `also_asks` for info-only changes) and fans out affected applications in parallel `recheck-lender-batch` child tasks (3 retries) that create new `recheck` runs so earlier results remain in history. Each `recheck` run is unique per application and published version (`recheck_version_id`), so a retried batch skips the runs it already finished (D-086).
- **Without the engine:** `runUnderwriteInline` (`packages/workflows/src/underwrite/run-inline.ts`) runs the same four steps in-process, children in parallel but without retries. `pnpm seed:demo` and the end-to-end API test use it, so neither needs Hatchet running (D-091).
