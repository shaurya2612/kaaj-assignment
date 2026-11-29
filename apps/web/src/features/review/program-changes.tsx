/** Programs a draft adds, removes or changes, with each changed part said before and after. */
import { renderCondition, type RenderVocabulary } from '@lender-match/core/browser';
import type { Change, Program, ProgramField } from '@lender-match/core';
import { BeforeAfter, ChangeSection } from './rule-changes';
import { PROGRAM_FIELD_WORD } from './change-words';

type Diff = { added: Program[]; removed: Program[]; changed: Change<Program, ProgramField>[] };

function partText(p: Program, field: ProgramField, vocab: RenderVocabulary): string {
  if (field === 'appliesWhen') return p.appliesWhen == null ? 'Applies to every application.' : `Applies when ${renderCondition(p.appliesWhen, vocab)}.`;
  if (field === 'rank') return `Tried ${ordinal(p.rank)} when several programs fit.`;
  return p[field] || 'None.';
}

const ordinal = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'}`;

export function ProgramChanges({ diff, vocab }: { diff: Diff; vocab: RenderVocabulary }) {
  const lists = [
    { title: 'Programs added', items: diff.added },
    { title: 'Programs removed', items: diff.removed },
  ];
  return (
    <>
      {lists.map(
        ({ title, items }) =>
          items.length > 0 && (
            <ChangeSection key={title} title={title} count={items.length}>
              {items.map((p) => (
                <li key={p.key} className="rounded-lg border px-4 py-3">
                  <p className="font-medium">{p.name}</p>
                  <p className="text-sm text-muted-foreground">{partText(p, 'appliesWhen', vocab)}</p>
                </li>
              ))}
            </ChangeSection>
          ),
      )}
      {diff.changed.length > 0 && (
        <ChangeSection title="Programs changed" count={diff.changed.length}>
          {diff.changed.map((c) => (
            <li key={c.after.key} className="space-y-3 rounded-lg border px-4 py-3">
              <p className="font-medium">{c.after.name}</p>
              {c.changed.map((f) => (
                <div key={f} className="space-y-1">
                  <p className="text-sm text-muted-foreground">Changed {PROGRAM_FIELD_WORD[f]}:</p>
                  <BeforeAfter label="Before">
                    <p className="text-sm text-muted-foreground line-through decoration-muted-foreground/40">{partText(c.before, f, vocab)}</p>
                  </BeforeAfter>
                  <BeforeAfter label="Now">
                    <p className="text-sm">{partText(c.after, f, vocab)}</p>
                  </BeforeAfter>
                </div>
              ))}
            </li>
          ))}
        </ChangeSection>
      )}
    </>
  );
}
