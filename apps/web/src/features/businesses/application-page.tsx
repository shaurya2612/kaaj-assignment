/** Loan application detail view: check progress, follow-up questions, grouped lender results, support details. */
import { Link, useParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { LenderResult } from '@/lib/business-api-types';
import { businessPaths } from '@/lib/paths';
import { AnswersChangedNotice } from './answers-changed-notice';
import { ApplicationHeader } from './application-header';
import { LenderConfirmDialog } from './lender-confirm-dialog';
import { missingForCheck } from './missing-answers';
import { MissingAnswersNotice } from './missing-answers-notice';
import { EarlierResults, PolicyUpdateNote } from './policy-history';
import { RequestMoreQuestions } from './request-more-questions';
import { ResultGroups } from './result-groups';
import { RunStatusBanner } from './run-status-banner';
import { useApplicationCheck } from './use-application-check';
import { useApplication, useFormFields, useTaxonomy } from './use-businesses';
import { WithdrawRequestButton } from './withdraw-request-button';

/** A lender card offers its own questions when answers could decide it, or move it to a better program. */
const offersQuestions = (r: LenderResult) => r.status === 'needs_info' || (r.status === 'eligible' && !!r.pendingBetter);

export function ApplicationPage() {
  const { id = '', appId = '' } = useParams();
  const appQuery = useApplication(appId);
  const taxonomy = useTaxonomy();
  const fields = useFormFields({});
  const { resultsQuery, data, run, inProgress, checkLenders } = useApplicationCheck(appId);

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
  const open = app.status === 'submitted';
  const changed = data?.answersChangedSinceCheck ?? [];
  // The changed-answers notice carries its own button, so the header doesn't repeat it.
  const canCheck = app.status !== 'withdrawn' && !inProgress && changed.length === 0;
  const showEmpty = results.length === 0 && !inProgress && run?.status !== 'failed';
  // A check that stopped on missing answers links to where to add them, instead of a sentence listing them.
  const missing = run?.status === 'failed' && app.status !== 'withdrawn' ? missingForCheck(fields.data ?? [], app.answers) : [];

  return (
    <div className="space-y-8">
      <ApplicationHeader
        app={app}
        taxonomy={taxonomy.data}
        canCheck={canCheck}
        starting={checkLenders.isPending}
        onCheck={() => checkLenders.mutate()}
        extra={
          app.status !== 'withdrawn' && (
            <>
              {open && <WithdrawRequestButton applicationId={app.id} businessId={app.businessId} />}
              <Button asChild variant="ghost"><Link to={businessPaths.editApplication(app.businessId, app.id)}>Edit</Link></Button>
            </>
          )
        }
      />

      {missing.length > 0 ? <MissingAnswersNotice app={app} missing={missing} /> : <RunStatusBanner run={run} hasResults={results.length > 0} />}
      {!inProgress && (
        <AnswersChangedNotice changed={changed} fields={fields.data} checking={checkLenders.isPending} onCheckAgain={() => checkLenders.mutate()} />
      )}
      {open && results.length > 0 && (
        <RequestMoreQuestions applicationId={app.id} answers={app.answers} nextQuestions={data?.nextQuestions ?? []} taxonomy={taxonomy.data} checking={inProgress} />
      )}
      {showEmpty ? (
        <p className="rounded-lg border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
          No lender results yet. Click {app.status === 'draft' ? 'Check lenders' : 'Check lenders again'} to compare this request with every published lender policy.
        </p>
      ) : (
        <ResultGroups
          results={results}
          renderBanner={(r) => <PolicyUpdateNote result={r} />}
          renderAction={(r) =>
            open && !inProgress && offersQuestions(r) ? <LenderConfirmDialog applicationId={app.id} result={r} saved={app.answers} taxonomy={taxonomy.data} /> : null
          }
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
