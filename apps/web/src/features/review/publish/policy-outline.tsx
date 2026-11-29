/** The program list beside the policy document (D-096): jump to a section, with its number of changes. */
import { cn } from '@/lib/utils';
import { changesIn, type DocSection } from './document-lines';
import { sectionAnchor } from './policy-document';

export function PolicyOutline({ sections, showChanges }: { sections: DocSection[]; showChanges: boolean }) {
  const jump = (s: DocSection) => document.getElementById(sectionAnchor(s))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <nav aria-label="Jump to a program" className="space-y-0.5 text-sm">
      {sections.map((s) => {
        const n = showChanges ? changesIn(s) : 0;
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => jump(s)}
            className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <span className={cn('truncate', s.programChange === 'removed' && 'line-through')}>{s.title}</span>
            {n > 0 && (
              <span className="shrink-0 rounded-full bg-secondary px-1.5 text-xs text-secondary-foreground" aria-label={`${n} ${n === 1 ? 'change' : 'changes'}`}>
                {n}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
