/**
 * The policy as one document (D-096): each section with who it's for, then its rules under
 * Required, Preferred and "The lender will also ask for". In "Changes", unchanged rules fold away.
 */
import { renderCondition, type RenderVocabulary } from '@lender-match/core/browser';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Program } from '@/lib/api-types';
import { cn } from '@/lib/utils';
import { listWords, PROGRAM_FIELD_WORD } from '../change-words';
import { DiffLineRow } from './diff-line';
import { lineRule, type DocSection } from './document-lines';
import { shownItems, type DocMode } from './fold-lines';
import { GROUP_TITLE, groupOf } from './policy-sections';

const PROGRAM_BADGE = { added: 'New program', removed: 'Program removed', changed: 'Program changed' } as const;

export const sectionAnchor = (s: Pick<DocSection, 'id'>) => `policy-${s.id}`;

/** Who a program is for, in words, and its rate note. */
function ProgramLine({ program, vocab }: { program: Program; vocab: RenderVocabulary }) {
  return (
    <p className="text-sm text-muted-foreground">
      {program.appliesWhen != null ? `For deals where ${renderCondition(program.appliesWhen, vocab)}.` : 'For any deal.'}
      {program.description && ` ${program.description}`}
      {program.rateNote && ` ${program.rateNote}`}
    </p>
  );
}

function Section({ section: s, vocab, mode }: { section: DocSection; vocab: RenderVocabulary; mode: DocMode }) {
  const [opened, setOpened] = useState<Set<number>>(new Set());
  const items = shownItems(s.lines, mode, opened);
  let lastGroup: string | null = null;
  return (
    <section id={sectionAnchor(s)} aria-label={s.title} className="scroll-mt-24 space-y-1.5">
      <h4 className="flex flex-wrap items-center gap-2 text-base font-semibold tracking-tight">
        <span className={cn(s.programChange === 'removed' && 'text-muted-foreground line-through')}>{s.title}</span>
        {s.programChange && <Badge variant="secondary">{PROGRAM_BADGE[s.programChange]}</Badge>}
      </h4>
      {s.program && <ProgramLine program={s.program} vocab={vocab} />}
      {s.programFields.length > 0 && <p className="text-sm text-muted-foreground">Changed {listWords(s.programFields.map((f) => PROGRAM_FIELD_WORD[f]))}.</p>}
      {s.lines.length === 0 && s.program && <p className="text-sm text-muted-foreground">Nothing of its own: only the rules for every deal.</p>}
      <ul className="space-y-0.5">
        {items.map((item) => {
          if (item.type === 'fold') {
            lastGroup = null;
            return (
              <li key={`fold-${item.start}`}>
                <Button variant="ghost" size="sm" className="h-7 w-full justify-start px-2 text-muted-foreground" onClick={() => setOpened((o) => new Set([...o, item.start]))}>
                  ··· {item.count} unchanged {item.count === 1 ? 'rule' : 'rules'}
                </Button>
              </li>
            );
          }
          const group = groupOf(lineRule(item.line));
          const heading = group !== lastGroup ? GROUP_TITLE[group] : null;
          lastGroup = group;
          return (
            <GroupedLine key={item.index} heading={heading}>
              <DiffLineRow line={item.line} vocab={vocab} />
            </GroupedLine>
          );
        })}
      </ul>
    </section>
  );
}

function GroupedLine({ heading, children }: { heading: string | null; children: React.ReactNode }) {
  return (
    <>
      {heading && <li className="list-none pt-1.5 text-[0.7rem] font-semibold tracking-wider text-muted-foreground uppercase">{heading}</li>}
      {children}
    </>
  );
}

export function PolicyDocument({ sections, vocab, mode }: { sections: DocSection[]; vocab: RenderVocabulary; mode: DocMode }) {
  return (
    <div className="space-y-6">
      {sections.map((s) => (
        <Section key={s.id} section={s} vocab={vocab} mode={mode} />
      ))}
    </div>
  );
}
