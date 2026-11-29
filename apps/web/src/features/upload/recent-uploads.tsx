/** The latest uploads with their status, refreshed while any of them is still being extracted. */
import { useQuery } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { Link } from 'react-router';
import { StatusBadge } from '@/components/status-badge';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { lenderPaths } from '@/lib/paths';
import { isFinished, timeAgo } from '@/lib/run-stage';

export function RecentUploads() {
  const docs = useQuery({
    queryKey: ['documents'],
    queryFn: api.recentDocuments,
    refetchInterval: (q) => (q.state.data?.some((d) => !isFinished(d.status)) ? 3000 : false),
  });
  const now = Date.now();

  return (
    <section aria-labelledby="recent-heading">
      <h2 id="recent-heading" className="text-sm font-medium text-muted-foreground">
        Recent uploads
      </h2>
      {docs.isLoading && (
        <div className="mt-4 space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      )}
      {docs.isError && <p className="mt-4 text-sm text-destructive">Couldn’t load your uploads. Try refreshing the page.</p>}
      {docs.data?.length === 0 && (
        <p className="mt-4 rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          Nothing uploaded yet. The first policy you add shows up here.
        </p>
      )}
      {!!docs.data?.length && (
        <ul className="mt-3 divide-y border-y">
          {docs.data.map((d) => (
            <li key={d.id}>
              <Link
                to={lenderPaths.uploadStatus(d.id)}
                className="-mx-2 flex items-center gap-3 rounded-md px-2 py-3 transition-colors hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <FileText className="size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{d.lenderName ?? d.filename}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {d.lenderName ? `${d.filename}, ` : ''}
                    {timeAgo(d.lastRunAt, now)}
                  </p>
                </div>
                <StatusBadge status={d.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
