import { Badge } from '@/components/ui/badge';
import type { RunStatus } from '@/lib/api';
import { STATUS_LABEL } from '@/lib/run-stage';
import { cn } from '@/lib/utils';

/** Each status's colours on top of shadcn's Badge: green when ready, red when it didn't finish. */
const TONE: Record<RunStatus, string> = {
  queued: 'bg-muted text-muted-foreground',
  extracting: 'bg-accent text-foreground',
  validating: 'bg-accent text-foreground',
  pending_review: 'bg-success-soft text-primary',
  failed: 'bg-destructive/10 text-destructive',
};

/** A run's status in a word, with a dot that pulses while it's still working. */
export function StatusBadge({ status, className }: { status: RunStatus; className?: string }) {
  const working = status === 'extracting' || status === 'validating' || status === 'queued';
  return (
    <Badge variant="secondary" className={cn('gap-1.5 px-2.5', TONE[status], className)}>
      <span className={cn('size-1.5 rounded-full bg-current', working && 'motion-safe:animate-pulse')} aria-hidden />
      {STATUS_LABEL[status]}
    </Badge>
  );
}
