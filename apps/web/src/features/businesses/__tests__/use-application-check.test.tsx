import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { stubApi } from '../../../../test/render';
import { useApplicationCheck } from '../use-application-check';

const run = (status: string) => ({ id: 'r1', applicationId: 'a1', kind: 'submit', status, totalLenders: 5, completedLenders: 5, asOf: '', hatchetRunId: null, error: null, startedAt: null, finishedAt: null, createdAt: '' });

describe('useApplicationCheck', () => {
  it('fetches the results again when the running check finishes', async () => {
    let resultsCalls = 0;
    stubApi({
      'GET /applications/a1/results': () => {
        resultsCalls += 1;
        return { applicationId: 'a1', businessId: 'b1', status: 'submitted', latestRun: run('evaluating'), checking: resultsCalls === 1 ? { runId: 'r1', status: 'evaluating', completedLenders: 4, totalLenders: 5 } : null, answersChangedSinceCheck: [], results: [], nextQuestions: [] };
      },
      'GET /runs/r1': run('completed'),
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const { result } = renderHook(() => useApplicationCheck('a1'), { wrapper });

    await waitFor(() => expect(result.current.run?.status).toBe('completed'));
    expect(result.current.inProgress).toBe(false);
    await waitFor(() => expect(resultsCalls).toBeGreaterThanOrEqual(2));
  });
});
