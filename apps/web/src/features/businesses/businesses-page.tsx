/** Business portal index: every business, its state, industry, latest request, and "Add a business". */
import { BriefcaseBusiness, ChevronRight, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { BusinessSummary } from '@/lib/business-api-types';
import { businessPaths } from '@/lib/paths';
import { applicationStatusLabel, taxonomyLabel } from './business-format';
import { useBusinesses, useTaxonomy } from './use-businesses';

export function BusinessesPage() {
  const businesses = useBusinesses();
  const taxonomy = useTaxonomy();

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">Businesses</h1>
          <p className="text-muted-foreground">
            Manage business profiles once, then check any loan request against every published lender.
          </p>
        </div>
        <Button asChild>
          <Link to={businessPaths.create}>
            <Plus className="size-4" />
            Add a business
          </Link>
        </Button>
      </header>

      {businesses.isLoading && <Skeleton className="h-40 w-full" />}
      {businesses.isError && (
        <p className="text-sm text-destructive">Couldn’t load businesses. Try refreshing the page.</p>
      )}
      {businesses.data?.length === 0 && (
        <p className="rounded-lg border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
          No businesses yet.{' '}
          <Link to={businessPaths.create} className="underline underline-offset-4">
            Add a business
          </Link>{' '}
          to start checking lenders.
        </p>
      )}
      {!!businesses.data?.length && (
        <ul className="divide-y border-y">
          {businesses.data.map((biz) => (
            <BusinessRow key={biz.id} business={biz} industryLabel={taxonomyLabel(biz.industry, 'industry', taxonomy.data)} />
          ))}
        </ul>
      )}
    </div>
  );
}

function BusinessRow({ business, industryLabel }: { business: BusinessSummary; industryLabel: string }) {
  const latest = business.latestApplication;
  return (
    <li>
      <Link
        to={businessPaths.detail(business.id)}
        className="-mx-2 flex items-center gap-3 rounded-md px-2 py-4 transition-colors hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <BriefcaseBusiness className="size-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{business.name}</p>
          <p className="text-sm text-muted-foreground">
            {[business.state, industryLabel !== '—' ? industryLabel : null].filter(Boolean).join(' · ') || 'Profile incomplete'}
            {latest ? ` · Latest request: ${applicationStatusLabel(latest.status)}` : ' · No loan requests yet'}
          </p>
        </div>
        {latest && <Badge variant="secondary">{applicationStatusLabel(latest.status)}</Badge>}
        <ChevronRight className="size-4 text-muted-foreground" />
      </Link>
    </li>
  );
}
