/**
 * The policy rules, grouped as the lender writes them: those for every deal first, then each program
 * in order with when it applies. Unreviewed ones the checks question come first within a group, the
 * reviewer can narrow the list to what still needs them, and can add a rule of their own (D-059).
 */
import { renderCondition } from '@lender-match/core/browser';
import { useState } from 'react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { Program, ReviewRule } from '@/lib/api-types';
import type { Catalog } from '@/lib/catalog';
import { AddRuleButton } from './add-rule-button';
import { TabIntro } from './labels';
import { PageLink } from './pdf-pane';
import { RuleCard } from './rule-card';
import { needsLook } from './rule-parts';

type Filter = 'all' | 'flagged' | 'pending';
const FILTERS: Record<Filter, (r: ReviewRule) => boolean> = {
  all: () => true,
  flagged: needsLook,
  pending: (r) => r.reviewStatus === 'pending',
};

type Props = { rules: ReviewRule[]; programs: Program[]; catalog: Catalog; versionId: string; documentId: string | null; readOnly: boolean };

export function RuleList({ rules, programs, catalog, versionId, documentId, readOnly }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const shown = rules.filter(FILTERS[filter]).sort((a, b) => Number(needsLook(b)) - Number(needsLook(a)));
  const groups = [
    { key: null, title: 'For every deal', program: null as Program | null },
    ...[...programs].sort((a, b) => a.rank - b.rank).map((p) => ({ key: p.key, title: p.name, program: p })),
  ].map((g) => ({ ...g, rules: shown.filter((r) => r.program === g.key) }));

  return (
    <div className="space-y-8">
      <TabIntro>
        The rules the system read from the policy and will check automatically. Approve, change or reject each one.{' '}
        <strong className="font-medium text-foreground">Flagged by checks</strong> shows rules the automatic checks think may not match
        their sentence.
      </TabIntro>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup type="single" variant="outline" size="sm" value={filter} onValueChange={(v) => v && setFilter(v as Filter)} aria-label="Show">
          <ToggleGroupItem value="all">All {rules.length}</ToggleGroupItem>
          <ToggleGroupItem value="flagged">Flagged by checks {rules.filter(FILTERS.flagged).length}</ToggleGroupItem>
          <ToggleGroupItem value="pending">Not reviewed yet {rules.filter(FILTERS.pending).length}</ToggleGroupItem>
        </ToggleGroup>
        {!readOnly && <AddRuleButton versionId={versionId} documentId={documentId} programs={programs} catalog={catalog} />}
      </div>
      {groups.map((g) =>
        g.rules.length || (g.program && filter === 'all') ? (
          <section key={g.key ?? '*'} className="space-y-3" aria-label={g.title}>
            <header className="space-y-1">
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-semibold tracking-tight">{g.title}</h3>
                {g.program?.source && <PageLink page={g.program.source.page} />}
              </div>
              {g.program && <ProgramFacts program={g.program} catalog={catalog} />}
            </header>
            {g.rules.length ? (
              g.rules.map((r) => <RuleCard key={r.id} rule={r} catalog={catalog} versionId={versionId} readOnly={readOnly} />)
            ) : (
              <p className="text-sm text-muted-foreground">No policy rules of its own.</p>
            )}
          </section>
        ) : null,
      )}
      {!shown.length && <p className="text-sm text-muted-foreground">Nothing left here. Well done.</p>}
    </div>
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
