/** What the latest check is doing: progress while it runs, or why it couldn't finish (D-086). */
import { Loader2 } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import type { UnderwritingRun } from '@/lib/underwriting-api-types';

const OPEN = new Set(['queued', 'validating', 'evaluating']);

export const isRunOpen = (run: Pick<UnderwritingRun, 'status'> | null | undefined) => !!run && OPEN.has(run.status);

type RunStatusBannerProps = {
  run: Pick<UnderwritingRun, 'status' | 'totalLenders' | 'completedLenders' | 'error'> | null;
  hasResults: boolean;
};

export function RunStatusBanner({ run, hasResults }: RunStatusBannerProps) {
  if (!run) return null;
  if (isRunOpen(run)) {
    return (
      <Alert>
        <Loader2 className="size-4 animate-spin" />
        <AlertTitle>{run.totalLenders > 0 ? `Checking ${run.totalLenders} lenders… ${run.completedLenders} done` : 'Checking lenders…'}</AlertTitle>
        <AlertDescription>
          {hasResults
            ? 'The results below are from the last finished check. They update when this check finishes.'
            : 'Results appear here when every lender has been checked.'}
        </AlertDescription>
      </Alert>
    );
  }
  if (run.status === 'failed') {
    return (
      <Alert variant="destructive">
        <AlertTitle>Couldn’t finish checking lenders</AlertTitle>
        <AlertDescription>{run.error || 'Some required details were missing. Update the request and check lenders again.'}</AlertDescription>
      </Alert>
    );
  }
  return null;
}
