import { describe, expect, it, vi } from 'vitest';
import { startUnderwriting } from '../start-underwriting';

describe('startUnderwriting', () => {
  it('marks submitted, cancels open runs, creates a run, and records hatchetRunId', async () => {
    const deps = {
      runs: {
        create: vi.fn(async () => ({ id: 'run-1' }) as never),
        setHatchetRunId: vi.fn(async () => {}),
        setStatus: vi.fn(async () => {}),
        cancelOpenRuns: vi.fn(async () => {}),
        openRun: vi.fn(async () => null),
      },
      markSubmitted: vi.fn(async () => {}),
      trigger: vi.fn(async () => 'hatchet-99'),
    };

    const res = await startUnderwriting(deps, { applicationId: 'app-1', failOnceLender: 'citizens-bank' });
    expect(res).toEqual({ runId: 'run-1', hatchetRunId: 'hatchet-99' });
    expect(deps.markSubmitted).toHaveBeenCalledWith('app-1');
    expect(deps.runs.cancelOpenRuns).toHaveBeenCalledWith('app-1');
    expect(deps.trigger).toHaveBeenCalledWith(expect.objectContaining({ runId: 'run-1', failOnceLender: 'citizens-bank' }));
    expect(deps.runs.setHatchetRunId).toHaveBeenCalledWith('run-1', 'hatchet-99');
  });

  it('marks the run failed if triggering the workflow throws', async () => {
    const deps = {
      runs: {
        create: vi.fn(async () => ({ id: 'run-2' }) as never),
        setHatchetRunId: vi.fn(async () => {}),
        setStatus: vi.fn(async () => {}),
        cancelOpenRuns: vi.fn(async () => {}),
        openRun: vi.fn(async () => null),
      },
      markSubmitted: vi.fn(async () => {}),
      trigger: vi.fn(async () => {
        throw new Error('hatchet offline');
      }),
    };

    await expect(startUnderwriting(deps, { applicationId: 'app-1', kind: 'follow_up', lenderIds: ['l1'] })).rejects.toThrow(
      'hatchet offline',
    );
    expect(deps.markSubmitted).not.toHaveBeenCalled();
    expect(deps.runs.setStatus).toHaveBeenCalledWith('run-2', 'failed', { error: expect.stringContaining('hatchet offline') });
  });

  it('refuses a follow-up run while another run is still checking lenders, and cancels nothing', async () => {
    const deps = {
      runs: {
        create: vi.fn(async () => ({ id: 'run-3' }) as never),
        setHatchetRunId: vi.fn(async () => {}),
        setStatus: vi.fn(async () => {}),
        cancelOpenRuns: vi.fn(async () => {}),
        openRun: vi.fn(async () => ({ id: 'run-full', status: 'evaluating' }) as never),
      },
      markSubmitted: vi.fn(async () => {}),
      trigger: vi.fn(async () => 'hatchet-1'),
    };

    await expect(startUnderwriting(deps, { applicationId: 'app-1', kind: 'follow_up', lenderIds: ['l1'] })).rejects.toMatchObject({
      code: 'run_in_progress',
    });
    expect(deps.runs.cancelOpenRuns).not.toHaveBeenCalled();
    expect(deps.runs.create).not.toHaveBeenCalled();
    expect(deps.trigger).not.toHaveBeenCalled();
  });

  it('starts a follow-up run without cancelling when nothing else is running', async () => {
    const deps = {
      runs: {
        create: vi.fn(async () => ({ id: 'run-4' }) as never),
        setHatchetRunId: vi.fn(async () => {}),
        setStatus: vi.fn(async () => {}),
        cancelOpenRuns: vi.fn(async () => {}),
        openRun: vi.fn(async () => null),
      },
      markSubmitted: vi.fn(async () => {}),
      trigger: vi.fn(async () => 'hatchet-4'),
    };

    await startUnderwriting(deps, { applicationId: 'app-1', kind: 'follow_up', lenderIds: ['l1'] });
    expect(deps.runs.cancelOpenRuns).not.toHaveBeenCalled();
    expect(deps.trigger).toHaveBeenCalledWith(expect.objectContaining({ runId: 'run-4', lenderIds: ['l1'] }));
  });
});
