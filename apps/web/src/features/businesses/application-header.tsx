/** A loan request's header: where it sits, what it's for, its status, and the Check lenders button. */
import { RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Taxonomy } from '@/lib/api-types';
import type { ApplicationDetail } from '@/lib/business-api-types';
import { businessPaths } from '@/lib/paths';
import { applicationStatusLabel, formatMoney, taxonomyLabel } from './business-format';

type ApplicationHeaderProps = {
  app: ApplicationDetail;
  taxonomy: Taxonomy | undefined;
  canCheck: boolean;
  starting: boolean;
  onCheck: () => void;
  /** Further actions beside the check button, e.g. Withdraw. */
  extra?: ReactNode;
};

export function ApplicationHeader({ app, taxonomy, canCheck, starting, onCheck, extra }: ApplicationHeaderProps) {
  const deal = app.dealAnswers;
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">
          <Link to={businessPaths.list} className="hover:underline">Businesses</Link> /{' '}
          <Link to={businessPaths.detail(app.businessId)} className="hover:underline">{app.businessName}</Link> / Loan request
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">
            {formatMoney(deal['loan.amount'] as number | undefined)} ·{' '}
            {taxonomyLabel(deal['equipment.type'] as string | undefined, 'equipment', taxonomy)}
          </h1>
          <Badge variant="secondary">{applicationStatusLabel(app.status)}</Badge>
        </div>
        <p className="text-muted-foreground">
          {typeof deal['loan.term_months'] === 'number' ? `${deal['loan.term_months']} months` : 'Term not set'}
          {typeof deal['equipment.year'] === 'number' ? ` · ${deal['equipment.year']} model year` : ''}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {extra}
        {canCheck && (
          <Button variant={app.status === 'draft' ? 'default' : 'outline'} onClick={onCheck} disabled={starting}>
            <RefreshCw className="size-4" />
            {starting ? 'Starting…' : app.status === 'draft' ? 'Check lenders' : 'Check lenders again'}
          </Button>
        )}
      </div>
    </header>
  );
}
