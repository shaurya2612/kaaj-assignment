/** The shown policy rules, grouped as the lender writes them: for every deal first, then each program in order with when it applies. */
import { renderCondition } from '@lender-match/core/browser';
import type { Program, ReviewRule } from '@/lib/api-types';
import type { Catalog } from '@/lib/catalog';
import { PageLink } from './pdf-pane';
import { RenameProgram } from './rename-program';
import { RuleCard } from './rule-card';

type Props = {
  rules: ReviewRule[];
  programs: Program[];
  catalog: Catalog;
  versionId: string;
  readOnly: boolean;
  /** Show programs with nothing shown, when nothing is narrowing the list. */
  showEmpty: boolean;
  selected: Set<string>;
  onSelect: (id: string, on: boolean) => void;
};

export function RuleGroups({ rules, programs, catalog, versionId, readOnly, showEmpty, selected, onSelect }: Props) {
  const groups = [
    { key: null, title: 'For every deal', program: null as Program | null },
    ...[...programs].sort((a, b) => a.rank - b.rank).map((p) => ({ key: p.key, title: p.name, program: p })),
  ].map((g) => ({ ...g, rules: rules.filter((r) => r.program === g.key) }));

  return groups.map((g) =>
    g.rules.length || (g.program && showEmpty) ? (
      <section key={g.key ?? '*'} className="space-y-3" aria-label={g.title}>
        <header className="space-y-1">
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-semibold tracking-tight">{g.title}</h3>
            {g.program?.source && <PageLink page={g.program.source.page} />}
            {g.program && !readOnly && <RenameProgram program={g.program} programs={programs} versionId={versionId} />}
          </div>
          {g.program && <ProgramFacts program={g.program} catalog={catalog} />}
        </header>
        {g.rules.length ? (
          g.rules.map((r) => (
            <RuleCard
              key={r.id}
              rule={r}
              catalog={catalog}
              versionId={versionId}
              readOnly={readOnly}
              selected={selected.has(r.id)}
              onSelectedChange={readOnly ? undefined : (on) => onSelect(r.id, on)}
            />
          ))
        ) : (
          <p className="text-sm text-muted-foreground">No policy rules of its own.</p>
        )}
      </section>
    ) : null,
  );
}

function ProgramFacts({ program, catalog }: { program: Program; catalog: Catalog }) {
  return (
    <div className="space-y-0.5 text-sm text-muted-foreground">
      {program.description && <p>{program.description}</p>}
      {program.appliesWhen != null && <p>Applies when {renderCondition(program.appliesWhen, catalog.vocab)}.</p>}
      {program.rateNote && <p>{program.rateNote}</p>}
    </div>
  );
}
