/** Policy rules a draft adds, removes or changes, each as the reviewer reads rules elsewhere. */
import type { Change, Rule, RuleField } from '@lender-match/core';
import type { RenderVocabulary } from '@lender-match/core/browser';
import { RULE_FIELD_WORD, listWords } from './change-words';
import { RuleText } from './rule-text';

type Shared = { vocab: RenderVocabulary; programName: (key: string | null) => string | null };

export function RuleChanges({ title, rules, removed, ...shared }: Shared & { title: string; rules: Rule[]; removed?: boolean }) {
  if (!rules.length) return null;
  return (
    <ChangeSection title={title} count={rules.length}>
      {rules.map((r, i) => (
        <li key={i} className="rounded-lg border px-4 py-3">
          <RuleText rule={r} vocab={shared.vocab} programName={shared.programName(r.program)} muted={removed} />
        </li>
      ))}
    </ChangeSection>
  );
}

export function ChangedRules({ changes, ...shared }: Shared & { changes: Change<Rule, RuleField>[] }) {
  if (!changes.length) return null;
  return (
    <ChangeSection title="Policy rules changed" count={changes.length}>
      {changes.map((c, i) => (
        <li key={i} className="space-y-3 rounded-lg border px-4 py-3">
          <p className="text-sm text-muted-foreground">Changed {listWords(c.changed.map((f) => RULE_FIELD_WORD[f]))}.</p>
          <BeforeAfter label="Before">
            <RuleText rule={c.before} vocab={shared.vocab} programName={shared.programName(c.before.program)} muted />
          </BeforeAfter>
          <BeforeAfter label="Now">
            <RuleText rule={c.after} vocab={shared.vocab} programName={shared.programName(c.after.program)} />
          </BeforeAfter>
        </li>
      ))}
    </ChangeSection>
  );
}

export function BeforeAfter({ label, children }: { label: 'Before' | 'Now'; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[4rem_minmax(0,1fr)] items-baseline gap-2">
      <span className="text-[0.7rem] font-semibold tracking-wider text-muted-foreground uppercase">{label}</span>
      <div>{children}</div>
    </div>
  );
}

export function ChangeSection({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="font-medium">
        {title} <span className="text-muted-foreground">{count}</span>
      </h3>
      <ul className="space-y-2">{children}</ul>
    </section>
  );
}
