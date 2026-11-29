/** Loan application detail view: live checking progress, grouped lender results, and support details. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, RefreshCw } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { businessApi } from '@/lib/business-api';
import { businessPaths } from '@/lib/paths';
import { applicationStatusLabel, formatMoney, taxonomyLabel } from './business-format';
import { ResultGroups } from './result-groups';
import { businessKeys, useApplication, useApplicationResults, useTaxonomy, useUnderwritingRun } from './use-businesses';

export function ApplicationPage() {
  const { id = '', appId = '' } = useParams();
  const queryClient = useQueryClient();
  const appQuery = useApplication(appId);
  const resultsQuery = useApplicationResults(appId);
  const taxonomy = useTaxonomy();

  const latestRunId = resultsQuery.data?.latestRun?.id ?? null;
  const runQuery = useUnderwritingRun(latestRunId);
  const run = runQuery.data ?? resultsQuery.data?.latestRun ?? null;
  const inProgress = !!run && (run.status === 'queued' || run.status === 'validating' || run.status === 'evaluating');

  useEffect(() => {
    if (run && !inProgress && resultsQuery.data?.latestRun?.status !== run.status) {
      void queryClient.invalidateQueries({ queryKey: businessKeys.results(appId) });
    }
  }, [run, inProgress, resultsQuery.data?.latestRun?.status, queryClient, appId]);

  const checkLenders = useMutation({
    mutationFn: () => businessApi.submitApplication(appId),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: businessKeys.results(appId) }),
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
  const results = resultsQuery.data?.results ?? [];

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            <Link to={businessPaths.list} className="hover:underline">Businesses</Link> /{' '}
            <Link to={businessPaths.detail(app.businessId)} className="hover:underline">{app.businessName}</Link> / Loan request
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold tracking-tight">
              {formatMoney(app.dealAnswers['loan.amount'] as number | undefined)} ·{' '}
              {taxonomyLabel(app.dealAnswers['equipment.type'] as string | undefined, 'equipment', taxonomy.data)}
            </h1>
            <Badge variant="secondary">{applicationStatusLabel(app.status)}</Badge>
          </div>
          <p className="text-muted-foreground">
            {typeof app.dealAnswers['loan.term_months'] === 'number' ? `${app.dealAnswers['loan.term_months']} months` : 'Term not set'}
            {typeof app.dealAnswers['equipment.year'] === 'number' ? ` · ${app.dealAnswers['equipment.year']} model year` : ''}
          </p>
        </div>
        {app.status === 'draft' && (
          <Button onClick={() => checkLenders.mutate()} disabled={checkLenders.isPending}>
            <RefreshCw className="size-4" />{checkLenders.isPending ? 'Starting…' : 'Check lenders'}
          </Button>
        )}
      </header>

      {inProgress && (
        <Alert>
          <Loader2 className="size-4 animate-spin" />
          <AlertTitle>{run.totalLenders > 0 ? `Checking ${run.totalLenders} lenders… ${run.completedLenders} done` : 'Checking lenders…'}</AlertTitle>
          <AlertDescription>Results appear automatically as each lender finishes.</AlertDescription>
        </Alert>
      )}
      {run?.status === 'failed' && (
        <Alert variant="destructive">
          <AlertTitle>Couldn’t finish checking lenders</AlertTitle>
          <AlertDescription>{run.error || 'Some required details were missing. Update the request and try again.'}</AlertDescription>
        </Alert>
      )}
      {results.length === 0 && !inProgress ? (
        <p className="rounded-lg border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
          No lender results yet. Click Check lenders to evaluate this request against every published policy.
        </p>
      ) : (
        <ResultGroups results={results} />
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
