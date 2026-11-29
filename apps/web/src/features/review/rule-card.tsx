/**
 * One policy rule: what the system checks, with its strictness as a pill (D-044, D-057), the sentence
 * from the policy it came from, anything the checks found, and the reviewer's choices: approve,
 * change or reject. Each part is labelled, so the system's rule and the lender's words aren't confused.
 */
import { renderRule } from '@lender-match/core/browser';
import { Check, Pencil, Undo2, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { ReviewRule } from '@/lib/api-types';
import type { Catalog } from '@/lib/catalog';
import { cn } from '@/lib/utils';
import { HINTS, SectionLabel } from './labels';
import { RuleSource } from './pdf-pane';
import { isEditable, draftOf } from './rule-edit';
import { RuleEditor } from './rule-editor';
import { FlagList, ReviewBadge } from './rule-parts';
import { RuleText } from './rule-text';
import { useReviewActions } from './use-review';

type Props = { rule: ReviewRule; catalog: Catalog; versionId: string; readOnly: boolean };

export function RuleCard({ rule, catalog, versionId, readOnly }: Props) {
  const [editing, setEditing] = useState(false);
  const { updateRule } = useReviewActions(versionId);
  const rejected = rule.reviewStatus === 'rejected';
  const save = (patch: Record<string, unknown>) =>
    updateRule.mutate({ id: rule.id, patch }, { onSuccess: () => setEditing(false) });
  const setStatus = (reviewStatus: string) => updateRule.mutate({ id: rule.id, patch: { reviewStatus } });

  return (
    <article className="space-y-3 rounded-lg border bg-card p-4" aria-label={renderRule(rule, catalog.vocab)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <SectionLabel hint={HINTS.rule}>Policy rule</SectionLabel>
          <div className={cn(rejected && 'text-muted-foreground line-through')}>
            <RuleText rule={rule} vocab={catalog.vocab} />
          </div>
        </div>
        <ReviewBadge status={rule.reviewerSource && rule.reviewStatus === 'edited' ? 'added' : rule.reviewStatus} />
      </div>
      <RuleSource rule={rule} />
      {!rejected && <FlagList flags={rule.flags} catalog={catalog} />}
      {rejected && <p className="text-sm text-muted-foreground">Left out when the policy is published.</p>}
      {editing && (
        <RuleEditor rule={rule} catalog={catalog} saving={updateRule.isPending} onSave={save} onCancel={() => setEditing(false)} />
      )}
      {!readOnly && !editing && (
        <div className="flex flex-wrap gap-1.5">
          {rejected ? (
            <Button size="sm" variant="ghost" onClick={() => setStatus('pending')} disabled={updateRule.isPending}>
              <Undo2 className="size-4" />
              Undo reject
            </Button>
          ) : (
            <>
              {rule.reviewStatus === 'pending' && (
                <Button size="sm" variant="outline" onClick={() => setStatus('approved')} disabled={updateRule.isPending}>
                  <Check className="size-4" />
                  Approve
                </Button>
              )}
              {rule.reviewStatus === 'approved' && (
                <Button size="sm" variant="ghost" onClick={() => setStatus('pending')} disabled={updateRule.isPending}>
                  <Undo2 className="size-4" />
                  Undo approval
                </Button>
              )}
              {isEditable(draftOf(rule)) && (
                <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
                  <Pencil className="size-4" />
                  Change
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => setStatus('rejected')} disabled={updateRule.isPending}>
                <X className="size-4" />
                Reject
              </Button>
            </>
          )}
        </div>
      )}
    </article>
  );
}
