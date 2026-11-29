/**
 * One policy rule: what the system checks, with its strictness as a pill (D-044, D-057), the sentence
 * from the policy it came from, anything the checks found, and the reviewer's choices: approve,
 * change or reject. Each part is labelled, so the system's rule and the lender's words aren't confused.
 */
import { renderRule } from '@lender-match/core/browser';
import { Pencil } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { ReviewRule } from '@/lib/api-types';
import type { Catalog } from '@/lib/catalog';
import { cn } from '@/lib/utils';
import { HINTS, SectionLabel } from './labels';
import { RuleSource } from './pdf-pane';
import { isEditable, draftOf } from './rule-edit';
import { RuleEditor } from './rule-editor';
import { ActionButton } from './action-button';
import { ACTIONS, actionsFor, type ReviewAction } from './review-actions';
import { FlagList, ReviewBadge } from './rule-parts';
import { RuleText } from './rule-text';
import { useReviewActions } from './use-review';

/** `onSelectedChange`: shows a checkbox for selecting the rule for a bulk action (D-061). */
type Props = {
  rule: ReviewRule;
  catalog: Catalog;
  versionId: string;
  readOnly: boolean;
  selected?: boolean;
  onSelectedChange?: (on: boolean) => void;
};

/** ⌘-click (Mac) or Ctrl-click (Windows) on the card selects it, except on its own buttons and links (D-062). */
export const isSelectClick = (e: { metaKey: boolean; ctrlKey: boolean; target: EventTarget | null }) =>
  (e.metaKey || e.ctrlKey) && !(e.target instanceof Element && e.target.closest('a, button, input, textarea, select, label, [role="checkbox"]'));

export function RuleCard({ rule, catalog, versionId, readOnly, selected = false, onSelectedChange }: Props) {
  const [editing, setEditing] = useState(false);
  const { updateRule } = useReviewActions(versionId);
  const rejected = rule.reviewStatus === 'rejected';
  const save = (patch: Record<string, unknown>) =>
    updateRule.mutate({ id: rule.id, patch }, { onSuccess: () => setEditing(false) });
  const label = renderRule(rule, catalog.vocab);
  const actions = actionsFor(rule);
  const act = (a: ReviewAction) => (
    <ActionButton
      key={a}
      action={a}
      variant={a === 'approve' ? 'outline' : 'ghost'}
      disabled={updateRule.isPending}
      onClick={() => updateRule.mutate({ id: rule.id, patch: { reviewStatus: ACTIONS[a].to } })}
    />
  );

  return (
    <article
      className={cn('space-y-3 rounded-lg border bg-card p-4', selected && 'border-primary/60 ring-1 ring-primary/30')}
      aria-label={label}
      onClick={onSelectedChange && ((e) => isSelectClick(e) && (e.preventDefault(), onSelectedChange(!selected)))}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <SectionLabel hint={HINTS.rule}>Policy rule</SectionLabel>
          <div className={cn(rejected && 'text-muted-foreground line-through')}>
            <RuleText rule={rule} vocab={catalog.vocab} />
          </div>
        </div>
        {/* The checkbox sits at the right, so the rule lines up with the rest of the card. */}
        <div className="flex shrink-0 items-center gap-2.5">
          <ReviewBadge status={rule.reviewerSource && rule.reviewStatus === 'edited' ? 'added' : rule.reviewStatus} />
          {onSelectedChange && <Checkbox checked={selected} onCheckedChange={(on) => onSelectedChange(on === true)} aria-label={`Select: ${label}`} />}
        </div>
      </div>
      <RuleSource rule={rule} />
      {!rejected && <FlagList flags={rule.flags} catalog={catalog} />}
      {rejected && <p className="text-sm text-muted-foreground">Left out when the policy is published.</p>}
      {editing && (
        <RuleEditor rule={rule} catalog={catalog} saving={updateRule.isPending} onSave={save} onCancel={() => setEditing(false)} />
      )}
      {!readOnly && !editing && (
        <div className="flex flex-wrap gap-1.5">
          {actions.filter((a) => a !== 'reject').map(act)}
          {!rejected && isEditable(draftOf(rule)) && (
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
              <Pencil className="size-4" />
              Change
            </Button>
          )}
          {actions.includes('reject') && act('reject')}
        </div>
      )}
    </article>
  );
}
