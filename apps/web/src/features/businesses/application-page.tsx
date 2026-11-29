/** Loan application detail view: check progress, grouped lender results, and support details. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { businessApi } from '@/lib/business-api';
import { friendlyError } from '@/lib/friendly-error';
import { businessPaths } from '@/lib/paths';
import { AnswersChangedNotice } from './answers-changed-notice';
import { ApplicationHeader } from './application-header';
import { EarlierResults, PolicyUpdateNote } from './policy-history';
import { ResultGroups } from './result-groups';
import { isRunOpen, RunStatusBanner } from './run-status-banner';
import { businessKeys, useApplication, useApplicationResults, useFormFields, useTaxonomy, useUnderwritingRun } from './use-businesses';

export function ApplicationPage() {
  const { id = '', appId = '' } = useParams();
  const queryClient = useQueryClient();
  const appQuery = useApplication(appId);
  const resultsQuery = useApplicationResults(appId);
  const taxonomy = useTaxonomy();
  const fields = useFormFields({});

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

  if (appQuery.isLoading || resultsQuery.isLoading) return <Skeleton className="h-64 w-full" />;
  if (appQuery.isError || !appQuery.data) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-destructive">Couldn’t load this loan request. Try refreshing or returning to the business.</p>
        <Button asChild variant="outline"><Link to={businessPaths.detail(id)}>Back to business</Link></Button>
      </div>
    );
  }

  const app = appQuery.data;
  const results = data?.results ?? [];
  const changed = data?.answersChangedSinceCheck ?? [];
  // The changed-answers notice carries its own button, so the header doesn't repeat it.
  const canCheck = app.status !== 'withdrawn' && !inProgress && changed.length === 0;
  const showEmpty = results.length === 0 && !inProgress && run?.status !== 'failed';

  return (
    <div className="space-y-8">
      <ApplicationHeader app={app} taxonomy={taxonomy.data} canCheck={canCheck} starting={checkLenders.isPending} onCheck={() => checkLenders.mutate()} />

      <RunStatusBanner run={run} hasResults={results.length > 0} />
      {!inProgress && (
        <AnswersChangedNotice
          changed={changed}
          fields={fields.data}
          checking={checkLenders.isPending}
          onCheckAgain={() => checkLenders.mutate()}
        />
      )}
      {showEmpty ? (
        <p className="rounded-lg border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
          No lender results yet. Click {app.status === 'draft' ? 'Check lenders' : 'Check lenders again'} to compare this request with every published lender policy.
        </p>
      ) : (
        <ResultGroups
          results={results}
          renderBanner={(r) => <PolicyUpdateNote result={r} />}
          renderFooter={(r) => <EarlierResults result={r} />}
        />
      )}

      <details className="rounded-lg border bg-card px-4 py-3 text-xs text-muted-foreground">
        <summary className="cursor-pointer font-medium text-foreground">Details for support</summary>
        <dl className="mt-3 grid gap-1.5 font-mono">
          <div>Application ID: {app.id}</div>
          {run && <div>Latest run ID: {run.id} ({run.status})</div>}
          {run?.error && <div>Error: {run.error}</div>}
        </dl>
      </details>
    </div>
  );
}
