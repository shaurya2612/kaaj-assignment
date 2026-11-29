/**
 * Selecting policy rules and acting on them together (D-061): select all that the filters show, then
 * only the actions every selected rule allows on its own card.
 */
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import type { ReviewRule } from '@/lib/api-types';
import { cn } from '@/lib/utils';
import { ActionButton } from './action-button';
import { commonActions, type ReviewAction } from './review-actions';

type Props = { shown: ReviewRule[]; selected: ReviewRule[]; busy: boolean; onSelect: (ids: string[]) => void; onAction: (action: ReviewAction) => void };

export function BulkBar({ shown, selected, busy, onSelect, onAction }: Props) {
  if (!shown.length) return null;
  const all = selected.length === shown.length;
  const actions = commonActions(selected);
  return (
    <div className={cn('flex min-h-12 flex-wrap items-center gap-3 rounded-lg border px-3 py-2', selected.length > 0 && 'sticky top-16 z-10 bg-background shadow-sm')}>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={all ? true : selected.length ? 'indeterminate' : false}
          onCheckedChange={() => onSelect(all ? [] : shown.map((r) => r.id))}
          aria-label={`Select all ${shown.length} shown`}
        />
        {selected.length ? `${selected.length} of ${shown.length} selected` : `Select all ${shown.length} shown`}
      </label>
      {selected.length > 0 && (
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {busy && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Saving" />}
          {actions.map((a) => (
            <ActionButton key={a} action={a} variant={a === 'approve' ? 'default' : 'outline'} disabled={busy} onClick={() => onAction(a)} count={selected.length} />
          ))}
          {!actions.length && <p className="text-sm text-muted-foreground">These have no action in common. Select fewer, or filter by review status.</p>}
          <Button size="sm" variant="ghost" onClick={() => onSelect([])}>
            Clear selection
          </Button>
        </div>
      )}
    </div>
  );
}
