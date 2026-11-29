/** One lender's match card: status pill, program line, fit-score meter, criteria breakdown, and notes. */
import { CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import type { LenderResult } from '@/lib/business-api-types';
import { LenderCriteriaList } from './lender-criteria-list';

type LenderResultCardProps = {
  result: LenderResult;
  banner?: ReactNode;
  action?: ReactNode;
  footer?: ReactNode;
};

function StatusBadge({ status }: { status: LenderResult['status'] }) {
  if (status === 'eligible') return <Badge className="bg-success-soft text-primary">Eligible</Badge>;
  if (status === 'needs_info') return <Badge className="bg-flag-soft text-flag">Needs more information</Badge>;
  if (status === 'error') return <Badge variant="secondary" className="bg-destructive/10 text-destructive">Could not check</Badge>;
  return <Badge variant="secondary" className="bg-destructive/10 text-destructive">Not eligible</Badge>;
}

export function LenderResultCard({ result, banner, action, footer }: LenderResultCardProps) {
  return (
    <Card className="shadow-none">
      <CardHeader className="space-y-3 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold tracking-tight">{result.lenderName}</h3>
              <StatusBadge status={result.status} />
            </div>
            {result.status !== 'error' && <p className="text-sm text-muted-foreground">{result.summary}</p>}
            {result.bestConfirmed?.rateNote && (
              <p className="text-xs text-muted-foreground">Published rate note: {result.bestConfirmed.rateNote}</p>
            )}
          </div>
          {result.status !== 'error' && (
            <div className="min-w-36 space-y-1 text-right">
              <div className="flex items-center justify-end gap-1.5">
                {result.provisional && <Badge variant="outline" className="text-[11px] font-normal">Provisional</Badge>}
                <span className="text-sm font-semibold tabular-nums">{result.fitScore} / 100</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${result.fitScore}%` }} />
              </div>
            </div>
          )}
        </div>
        {banner}
        {action && <div className="pt-1">{action}</div>}
      </CardHeader>

      <CardContent className="space-y-4 border-t pt-4">
        {result.status === 'error' ? (
          <div className="flex items-start gap-2 text-sm text-destructive">
            <CircleAlert className="mt-0.5 size-4 shrink-0" />
            <span>{result.summary}</span>
          </div>
        ) : (
          <LenderCriteriaList result={result} />
        )}
        {footer}
      </CardContent>
    </Card>
  );
}
