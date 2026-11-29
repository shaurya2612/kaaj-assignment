/**
 * "Your decisions": everything the reviewer decided on this draft, in one place to check before
 * publishing, each with a way to undo it (D-054).
 */
import type { ReactNode } from 'react';
import type { Version } from '@/lib/api-types';
import type { Catalog } from '@/lib/catalog';
import { ChangedRow, SentenceRow, StatusRow } from './decision-rows';
import { decisionsOf, putBackPatch } from './decisions';
import { TabIntro } from './labels';
import { useReviewActions } from './use-review';

function Section({ title, hint, count, children }: { title: string; hint: string; count: number; children: ReactNode }) {
  if (!count) return null;
  return (
    <section className="space-y-3" aria-label={title}>
      <header>
        <h3 className="font-semibold">
          {title} <span className="font-normal text-muted-foreground">{count}</span>
        </h3>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </header>
      {children}
    </section>
  );
}

export function DecisionsPanel({ version, catalog, readOnly }: { version: Version; catalog: Catalog; readOnly: boolean }) {
  const d = decisionsOf(version);
  const { updateRule, reopenClause, deleteRule } = useReviewActions(version.id);
  const props = {
    catalog,
    readOnly,
    busy: updateRule.isPending || reopenClause.isPending || deleteRule.isPending,
    programName: (key: string | null) => version.programs.find((p) => p.key === key)?.name,
  };
  const setPending = (id: string) => updateRule.mutate({ id, patch: { reviewStatus: 'pending' } });

  if (!d.count) return <p className="text-sm text-muted-foreground">You haven’t made any decisions on this draft yet.</p>;
  return (
    <div className="space-y-8">
      <TabIntro>Everything you changed or decided in this draft, to check before publishing. Each one can be undone.</TabIntro>
      <Section title="Policy rules you changed" hint="Compare each with the version the system first read. “Put it back” restores that version." count={d.changed.length}>
        {d.changed.map((r) => (
          <ChangedRow key={r.id} rule={r} {...props} onPutBack={() => updateRule.mutate({ id: r.id, patch: putBackPatch(r)! })} />
        ))}
      </Section>
      <Section title="Policy rules you added" hint="Rules you added yourself, not from a sentence in the PDF. Removing one deletes it from this draft." count={d.added.length}>
        {d.added.map((r) => (
          <StatusRow key={r.id} rule={r} {...props} onUndo={() => deleteRule.mutate(r.id)} />
        ))}
      </Section>
      <Section title="Sentences you decided on" hint="Undoing a decision opens the sentence again and removes any policy rule it added." count={d.sentences.length}>
        {d.sentences.map((s) => (
          <SentenceRow key={s.clause.id} decided={s} {...props} onUndo={() => reopenClause.mutate(s.clause.id)} />
        ))}
      </Section>
      <Section title="Policy rules you rejected" hint="These are left out when the policy is published." count={d.rejected.length}>
        {d.rejected.map((r) => (
          <StatusRow key={r.id} rule={r} {...props} onUndo={() => setPending(r.id)} />
        ))}
      </Section>
      <Section title="Policy rules you approved" hint="Approved as the system first read them." count={d.approved.length}>
        {d.approved.map((r) => (
          <StatusRow key={r.id} rule={r} {...props} onUndo={() => setPending(r.id)} />
        ))}
      </Section>
    </div>
  );
}
