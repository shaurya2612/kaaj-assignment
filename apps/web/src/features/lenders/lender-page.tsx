/** One lender: where its policy stands, the way into changing it, and every version it has had. */
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { Skeleton } from '@/components/ui/skeleton';
import { lenderPaths } from '@/lib/paths';
import { draftState } from './draft-state';
import { EditDraftButton } from './edit-draft-button';
import { useLenders } from './use-lenders';
import { VersionHistory } from './version-history';

export function LenderPage() {
  const { id = '' } = useParams();
  const lenders = useLenders();
  if (lenders.isError) return <p className="text-sm text-destructive">Couldn’t load this lender. Try refreshing the page.</p>;
  if (!lenders.data) return <Skeleton className="h-10 w-80" />;
  const lender = lenders.data.find((l) => l.id === id);
  if (!lender) return <p className="text-sm text-destructive">This lender no longer exists. It may have been removed.</p>;
  const state = draftState(lender);

  return (
    <div className="space-y-8">
      <Link to={lenderPaths.list} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        All lenders
      </Link>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold tracking-tight">{lender.name}</h1>
          <p className="text-muted-foreground">{summary(state)}</p>
        </div>
        <EditDraftButton lender={lender} />
      </header>
      <section aria-labelledby="history-heading" className="space-y-3">
        <div>
          <h2 id="history-heading" className="font-medium">
            Versions
          </h2>
          <p className="text-sm text-muted-foreground">Every version of this lender’s policy, newest first. Only the published one is used for matching.</p>
        </div>
        <VersionHistory versions={lender.versions} state={state} />
      </section>
    </div>
  );
}

function summary({ published, openDraft }: ReturnType<typeof draftState>) {
  const live = published ? `Version ${published.versionNo} is used for matching.` : 'Nothing is published yet, so this lender isn’t used for matching.';
  return openDraft ? `${live} Draft ${openDraft.versionNo} is waiting for review.` : live;
}
