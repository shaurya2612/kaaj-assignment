/** Small pieces of a requirement on the review screen: its review status and its flags, in words. */
import type { RuleFlag } from '@lender-match/core';
import { CONTRADICTS } from '@lender-match/core/browser';
import { AlertTriangle, Info } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import type { ReviewStatus } from '@/lib/api-types';
import type { Catalog } from '@/lib/catalog';
import { cn } from '@/lib/utils';
import { flagWords } from './flag-words';

/** `added`: a rule the reviewer added themselves and hasn't changed since (D-059). */
const STATUS: Record<ReviewStatus | 'added', { label: string; tone: string; meaning: string }> = {
  pending: { label: 'Not reviewed', tone: 'bg-muted text-muted-foreground', meaning: 'Read from the policy and not looked at yet.' },
  approved: { label: 'Approved', tone: 'bg-success-soft text-primary', meaning: 'A reviewer confirmed it as it is.' },
  edited: { label: 'Edited', tone: 'bg-success-soft text-primary', meaning: 'A reviewer changed it after it was read from the policy. Approve it to confirm the change.' },
  rejected: { label: 'Rejected', tone: 'bg-destructive/10 text-destructive', meaning: 'Left out when the policy is published.' },
  added: { label: 'Added by you', tone: 'bg-success-soft text-primary', meaning: 'A reviewer added it, not from a sentence in the PDF.' },
};

/** Each review status in words, for filters. */
export const STATUS_LABEL = Object.fromEntries(Object.entries(STATUS).filter(([k]) => k !== 'added').map(([k, v]) => [k, v.label])) as Record<ReviewStatus, string>;

/** The status in a word, with what it means on hover or keyboard focus. */
export function ReviewBadge({ status }: { status: ReviewStatus | 'added' }) {
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="secondary" tabIndex={0} className={cn('shrink-0 cursor-default', STATUS[status].tone)}>
            {STATUS[status].label}
          </Badge>
        </TooltipTrigger>
        <TooltipContent className="max-w-64 text-pretty">{STATUS[status].meaning}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/** Problems found by the checks first (amber), then the reader's own notes (quiet). */
export function FlagList({ flags, catalog }: { flags: RuleFlag[]; catalog: Catalog }) {
  if (!flags.length) return null;
  const words = flags.map((f) => flagWords(f, catalog)).sort((a, b) => Number(a.isNote) - Number(b.isNote));
  return (
    <ul className="space-y-2">
      {words.map((w, i) => (
        <li key={i} className={cn('flex gap-2 rounded-md px-3 py-2 text-sm', w.isNote ? 'bg-muted/60' : 'bg-flag-soft')}>
          {w.isNote ? (
            <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          ) : (
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-flag" aria-hidden />
          )}
          <div className="min-w-0">
            <p className={cn('font-medium', !w.isNote && 'text-flag')}>{w.title}</p>
            <p className="text-muted-foreground">{w.detail}</p>
            {w.support && (
              <details className="mt-1 text-xs text-muted-foreground">
                <summary className="cursor-pointer hover:text-foreground">Details for support</summary>
                <p className="mt-1 break-words">{w.support}</p>
              </details>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** A flag that a check raised, as opposed to a note from the reading. */
export const hasProblem = (flags: RuleFlag[]) => flags.some((f) => f.code !== 'model_note');

/** Contradicts another rule: stays to look at until one of them is fixed or rejected, even once approved (D-097). */
export const contradicts = (rule: { flags: RuleFlag[] }) => rule.flags.some((f) => f.code === CONTRADICTS);

/** Flagged and not yet reviewed (once approved, changed or rejected, the reviewer has dealt with it), or contradicting another rule. */
export const needsLook = (rule: { flags: RuleFlag[]; reviewStatus: string }) =>
  (rule.reviewStatus === 'pending' && hasProblem(rule.flags)) || (rule.reviewStatus !== 'rejected' && contradicts(rule));
