/**
 * Sentences that need the reviewer's decision before publishing (D-038, D-050), a count of those
 * already decided (listed under "Your decisions", D-054), and, folded away, other policy text the
 * reading set aside, which never blocks (D-047).
 */
import { CheckCircle2 } from 'lucide-react';
import type { Clause, Program } from '@/lib/api-types';
import type { Catalog } from '@/lib/catalog';
import { ClauseCard } from './clause-card';
import { TabIntro } from './labels';
import { Quote } from './pdf-pane';

type Props = { clauses: Clause[]; programs: Program[]; catalog: Catalog; versionId: string; documentId: string | null; readOnly: boolean };

export function ClauseList({ clauses, ...rest }: Props) {
  const unmapped = clauses.filter((c) => c.category === 'unmapped');
  const open = unmapped.filter((c) => !c.resolution);
  const decided = unmapped.filter((c) => c.resolution);
  const other = clauses.filter((c) => c.category !== 'unmapped');

  return (
    <div className="space-y-8">
      {open.length ? (
        <section className="space-y-3" aria-label="Waiting for a decision">
          <TabIntro>
            Sentences from the policy that the system couldn’t turn into a policy rule on its own. Decide on each one before publishing:
            add a policy rule, hand it to an underwriter, or mark it as not needed.
          </TabIntro>
          {open.map((c) => (
            <ClauseCard key={c.id} clause={c} {...rest} />
          ))}
        </section>
      ) : (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <CheckCircle2 className="size-4 text-primary" aria-hidden />
          Every sentence has a decision.
        </p>
      )}
      {decided.length > 0 && (
        <p className="text-sm text-muted-foreground">
          {decided.length === 1 ? '1 sentence is' : `${decided.length} sentences are`} decided; see them under “Your decisions”.
        </p>
      )}
      {other.length > 0 && (
        <details className="group space-y-3">
          <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground">
            Other text in the policy ({other.length}), set aside because they aren’t conditions (headings, contact details, fine print)
          </summary>
          <div className="mt-3 space-y-3">
            {other.map((c) => (
              <Quote key={c.id} source={c.source} />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
