/** Every lender, with the version used for matching and whether a draft is waiting for review. */
import { Building2, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import type { LenderSummary } from '@/lib/api-types';
import { lenderPaths } from '@/lib/paths';
import { draftState } from './draft-state';
import { useLenders } from './use-lenders';

export function LendersPage() {
  const lenders = useLenders();
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Lenders</h1>
        <p className="text-muted-foreground">Each lender’s policy, its earlier versions, and any draft waiting for review.</p>
      </header>
      {lenders.isLoading && <Skeleton className="h-40 w-full" />}
      {lenders.isError && <p className="text-sm text-destructive">Couldn’t load the lenders. Try refreshing the page.</p>}
      {lenders.data?.length === 0 && (
        <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          No lenders yet. <Link to={lenderPaths.upload} className="underline underline-offset-4">Upload a policy</Link> to add the first one.
        </p>
      )}
      {!!lenders.data?.length && (
        <ul className="divide-y border-y">
          {lenders.data.map((l) => (
            <LenderRow key={l.id} lender={l} />
          ))}
        </ul>
      )}
    </div>
  );
}

function LenderRow({ lender }: { lender: LenderSummary }) {
  const { published, openDraft } = draftState(lender);
  const count = lender.versions.length;
  return (
    <li>
      <Link
        to={lenderPaths.detail(lender.id)}
        className="-mx-2 flex items-center gap-3 rounded-md px-2 py-4 transition-colors hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <Building2 className="size-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{lender.name}</p>
          <p className="text-sm text-muted-foreground">
            {published ? `Version ${published.versionNo} used for matching` : 'No published policy yet'} · {count} {count === 1 ? 'version' : 'versions'}
          </p>
        </div>
        {openDraft && <Badge className="bg-flag-soft text-flag">Draft {openDraft.versionNo} to review</Badge>}
        <ChevronRight className="size-4 text-muted-foreground" />
      </Link>
    </li>
  );
}
