/** Starts an underwriting run without waiting (D-004): submits draft, cancels open runs, persists run row. */
import type { UnderwritingRunKind } from '@lender-match/core';
import { ConflictError, type RunRepo } from '@lender-match/db';
import type { UnderwriteInput } from './types';

export type StartUnderwritingDeps = {
  runs: Pick<RunRepo, 'create' | 'setHatchetRunId' | 'setStatus' | 'cancelOpenRuns' | 'openRun'>;
  markSubmitted(applicationId: string): Promise<void>;
  trigger(input: UnderwriteInput): Promise<string>;
};

export type StartUnderwritingOptions = {
  applicationId: string;
  kind?: UnderwritingRunKind;
  lenderIds?: string[] | null;
  failOnceLender?: string | null;
  alwaysFailLender?: string | null;
};

export async function startUnderwriting(
  deps: StartUnderwritingDeps,
  options: StartUnderwritingOptions,
): Promise<{ runId: string; hatchetRunId: string }> {
  const kind = options.kind ?? 'submit';
  if (kind !== 'submit') await refuseWhileRunning(deps, options.applicationId);
  if (kind === 'submit') {
    await deps.markSubmitted(options.applicationId);
    // Only a full re-check replaces a run in progress; a scoped run would leave the rest unchecked (D-086).
    await deps.runs.cancelOpenRuns(options.applicationId);
  }
  const run = await deps.runs.create({
    applicationId: options.applicationId,
    kind,
    scopedLenderIds: options.lenderIds ?? null,
    totalLenders: options.lenderIds?.length ?? 0,
  });
  try {
    const hatchetRunId = await deps.trigger({
      runId: run.id,
      applicationId: options.applicationId,
      lenderIds: options.lenderIds ?? null,
      failOnceLender: options.failOnceLender ?? null,
      alwaysFailLender: options.alwaysFailLender ?? null,
    });
    await deps.runs.setHatchetRunId(run.id, hatchetRunId);
    return { runId: run.id, hatchetRunId };
  } catch (err) {
    await deps.runs.setStatus(run.id, 'failed', { error: `could not start the workflow: ${(err as Error).message}` });
    throw err;
  }
}

/** Refuses a scoped run while another run on the same application hasn't finished (D-086). */
export async function refuseWhileRunning(deps: Pick<StartUnderwritingDeps, 'runs'>, applicationId: string) {
  if (await deps.runs.openRun(applicationId)) {
    throw new ConflictError(
      'run_in_progress',
      'Lenders are still being checked for this loan request. Wait for the check to finish, then try again.',
    );
  }
}
