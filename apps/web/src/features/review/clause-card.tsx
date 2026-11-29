/**
 * A sentence from the policy that has no policy rule yet (D-038, D-057): why the reading couldn't turn it
 * into one, any fair-lending concern, and the three ways to decide on it. A sentence with a
 * fair-lending concern can only be set aside, unless the reviewer says the concern is mistaken.
 */
import { ListPlus, UserCheck, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Clause, Program } from '@/lib/api-types';
import type { Catalog } from '@/lib/catalog';
import { DismissDialog } from './dismiss-dialog';
import { FairLendingNote } from './fair-lending-note';
import { NewRuleDialog } from './new-rule-dialog';
import { HINTS, SectionLabel } from './labels';
import { Quote } from './pdf-pane';
import { useAddRule } from './use-add-rule';
import { useReviewActions } from './use-review';

type Props = { clause: Clause; programs: Program[]; catalog: Catalog; versionId: string; documentId: string | null; readOnly: boolean };

export function ClauseCard({ clause, programs, catalog, versionId, documentId, readOnly }: Props) {
  const [dialog, setDialog] = useState<'rule' | 'dismiss' | null>(null);
  const [overridden, setOverridden] = useState(false);
  const guarded = !!clause.fairLendingConcern && !overridden;
  const { resolveClause } = useReviewActions(versionId);
  const close = () => setDialog(null);
  const adding = useAddRule({ versionId, documentId, clause, onDone: close });

  return (
    <article className="space-y-3 rounded-lg border bg-card p-4">
      <div className="space-y-1.5">
        <SectionLabel hint={HINTS.sentence}>Sentence from the policy</SectionLabel>
        <Quote source={clause.source} />
      </div>
      {clause.reason && (
        <div className="space-y-1.5">
          <SectionLabel hint={HINTS.why}>Why there’s no rule yet</SectionLabel>
          <p className="text-sm">{catalog.humanize(clause.reason)}</p>
        </div>
      )}
      {clause.fairLendingConcern && <FairLendingNote concern={clause.fairLendingConcern} />}
      {!readOnly && (
        <div className="flex flex-wrap gap-1.5">
          {!guarded && (
            <>
              <Button size="sm" variant="outline" onClick={() => setDialog('rule')}>
                <ListPlus className="size-4" />
                Add a policy rule
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={resolveClause.isPending}
                onClick={() => resolveClause.mutate({ id: clause.id, body: { resolution: 'manual_check' } })}
              >
                <UserCheck className="size-4" />
                Underwriter checks it
              </Button>
            </>
          )}
          <Button size="sm" variant={guarded ? 'outline' : 'ghost'} onClick={() => setDialog('dismiss')}>
            <XCircle className="size-4" />
            Not needed
          </Button>
          {guarded && (
            <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={() => setOverridden(true)}>
              This isn’t a fair-lending issue
            </Button>
          )}
        </div>
      )}
      {dialog === 'rule' && (
        <NewRuleDialog
          clause={clause}
          programs={programs}
          catalog={catalog}
          saving={adding.saving}
          check={adding.check}
          onClose={() => (adding.reset(), close())}
          onSubmit={(form) => adding.submit(form)}
        />
      )}
      {dialog === 'dismiss' && (
        <DismissDialog
          quote={clause.source?.quote ?? clause.term ?? ''}
          saving={resolveClause.isPending}
          onClose={close}
          onSubmit={(note) => resolveClause.mutate({ id: clause.id, body: { resolution: 'dismissed', note } }, { onSuccess: close })}
        />
      )}
    </article>
  );
}
