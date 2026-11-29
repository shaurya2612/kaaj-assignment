/** A loan request's results and its latest check: polls while it runs, refreshes results when it ends. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { businessApi } from '@/lib/business-api';
import { friendlyError } from '@/lib/friendly-error';
import { isRunOpen } from './run-status-banner';
import { businessKeys, useApplicationResults, useUnderwritingRun } from './use-businesses';

export function useApplicationCheck(appId: string) {
  const queryClient = useQueryClient();
  const resultsQuery = useApplicationResults(appId);
  const data = resultsQuery.data;
  const runQuery = useUnderwritingRun(data?.checking?.runId ?? data?.latestRun?.id ?? null);
  const run = runQuery.data ?? data?.latestRun ?? null;
  const inProgress = isRunOpen(run);

  // When the check finishes, fetch the results it produced.
  useEffect(() => {
    if (run && !inProgress && data && (data.checking || data.latestRun?.status !== run.status)) {
      void queryClient.invalidateQueries({ queryKey: businessKeys.results(appId) });
    }
  }, [run, inProgress, data, queryClient, appId]);

  const checkLenders = useMutation({
    mutationFn: () => businessApi.submitApplication(appId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: businessKeys.results(appId) });
      void queryClient.invalidateQueries({ queryKey: businessKeys.application(appId) });
    },
    onError: (err) => toast.error(friendlyError(err)),
  });

  return { resultsQuery, data, run, inProgress, checkLenders };
}
