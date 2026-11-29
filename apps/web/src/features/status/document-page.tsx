/** One uploaded policy: where its latest reading is up to, refreshed every two seconds until it ends. */
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { friendlyError } from '@/lib/friendly-error';
import { lenderPaths } from '@/lib/paths';
import { elapsedSeconds, formatDuration, isFinished, timeAgo } from '@/lib/run-stage';
import { PipelineTrack } from './pipeline-track';
import { DraftSummary, FailurePanel } from './run-outcome';

/** The current time, ticking every second while `active`. */
function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

export function DocumentPage() {
  const { id = '' } = useParams();
  const doc = useQuery({
    queryKey: ['document', id],
    queryFn: () => api.document(id),
    refetchInterval: (q) => (q.state.data?.runs[0] && !isFinished(q.state.data.runs[0].status) ? 2000 : false),
  });
  const run = doc.data?.runs[0];
  const now = useNow(!!run && !isFinished(run.status));

  return (
    <div className="max-w-4xl">
      <Link to={lenderPaths.upload} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        All uploads
      </Link>
      {doc.isLoading && <Skeleton className="mt-8 h-10 w-80" />}
      {doc.isError && <p className="mt-8 text-sm text-destructive">{friendlyError(doc.error)}</p>}
      {doc.data && (
        <>
          <header className="mt-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <div className="min-w-0">
              <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-[2.5rem] sm:leading-[1.1]">
                {doc.data.lenderName ?? 'New policy'}
              </h1>
              <p className="mt-2 truncate text-muted-foreground">
                {doc.data.filename}
                {doc.data.pageCount ? `, ${doc.data.pageCount} ${doc.data.pageCount === 1 ? 'page' : 'pages'}` : ''}, uploaded{' '}
                {timeAgo(run?.createdAt ?? doc.data.uploadedAt, now)}
              </p>
            </div>
            {run && (
              <p className="text-sm text-muted-foreground tabular-nums" aria-live="off">
                {isFinished(run.status) ? 'Took ' : 'Running for '}
                <span className="font-medium text-foreground">{formatDuration(elapsedSeconds(run, now))}</span>
              </p>
            )}
          </header>
          {run && (
            <div className="mt-10 space-y-10">
              <PipelineTrack run={run} />
              <div aria-live="polite">
                {run.status === 'pending_review' && run.draftVersionId && <DraftSummary versionId={run.draftVersionId} />}
                {run.status === 'failed' && <FailurePanel run={run} documentId={doc.data.id} />}
                {!isFinished(run.status) && (
                  <p className="text-sm text-muted-foreground">This usually takes about a minute. You can leave this page; it carries on without you.</p>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
