/**
 * The policy rules, grouped as the lender writes them (RuleGroups). Unreviewed ones the checks question
 * come first within a group. The quick tabs and the Filters dialog narrow the list together, and the
 * reviewer can select what's shown and act on it at once (D-061), or add a rule of their own (D-059).
 */
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { Program, ReviewRule } from '@/lib/api-types';
import type { Catalog } from '@/lib/catalog';
import { AddRuleButton } from './add-rule-button';
import { BulkBar } from './bulk-bar';
import { TabIntro } from './labels';
import { RuleFilterDialog } from './rule-filter-dialog';
import { filterCount, matchesFilters, NO_FILTERS, type RuleFilters } from './rule-filters';
import { RuleGroups } from './rule-groups';
import { needsLook } from './rule-parts';
import { matchesSearch } from './rule-search';
import { RuleSearchBox } from './rule-search-box';
import { useBulkReview } from './use-bulk-review';

type Tab = 'all' | 'flagged' | 'pending';
const TABS: Record<Tab, (r: ReviewRule) => boolean> = {
  all: () => true,
  flagged: needsLook,
  pending: (r) => r.reviewStatus === 'pending',
};

type Props = { rules: ReviewRule[]; programs: Program[]; catalog: Catalog; versionId: string; documentId: string | null; readOnly: boolean };

export function RuleList({ rules, programs, catalog, versionId, documentId, readOnly }: Props) {
  const [params] = useSearchParams();
  const [tab, setTab] = useState<Tab>(params.get('show') === 'flagged' ? 'flagged' : 'all');
  const [filters, setFilters] = useState<RuleFilters>(NO_FILTERS);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const bulk = useBulkReview(versionId);
  const programName = (key: string | null) => programs.find((p) => p.key === key)?.name ?? null;
  const filtered = rules.filter((r) => matchesFilters(r, filters) && matchesSearch(r, query, catalog, programName(r.program)));
  const shown = filtered.filter(TABS[tab]).sort((a, b) => Number(needsLook(b)) - Number(needsLook(a)));
  // Only what's shown stays selected, so a bulk action never touches a rule the reviewer can't see.
  const chosen = shown.filter((r) => selected.has(r.id));
  const narrowed = tab !== 'all' || filterCount(filters) > 0 || query.trim() !== '';
  const select = (id: string, on: boolean) => setSelected((s) => new Set(on ? [...s, id] : [...s].filter((x) => x !== id)));

  return (
    <div className="space-y-6">
      <TabIntro>
        The rules the system read from the policy and will check automatically. Approve, change or reject each one, or select several (tick them, or ⌘-click or Ctrl-click a
        rule) and act on them together. <strong className="font-medium text-foreground">Flagged by checks</strong> shows rules the automatic checks think may
        not match their sentence.
      </TabIntro>
      <RuleSearchBox value={query} onChange={setQuery} />
      <div className="flex flex-wrap items-center gap-3">
        <ToggleGroup type="single" variant="outline" size="sm" value={tab} onValueChange={(v) => v && setTab(v as Tab)} aria-label="Show">
          <ToggleGroupItem value="all">All {filtered.length}</ToggleGroupItem>
          <ToggleGroupItem value="flagged">Flagged by checks {filtered.filter(TABS.flagged).length}</ToggleGroupItem>
          <ToggleGroupItem value="pending">Not reviewed yet {filtered.filter(TABS.pending).length}</ToggleGroupItem>
        </ToggleGroup>
        <RuleFilterDialog rules={rules} programs={programs} value={filters} onChange={setFilters} />
        {!readOnly && (
          <div className="ml-auto">
            <AddRuleButton versionId={versionId} documentId={documentId} programs={programs} catalog={catalog} />
          </div>
        )}
      </div>
      {!readOnly && (
        <BulkBar
          shown={shown}
          selected={chosen}
          busy={bulk.isPending}
          onSelect={(ids) => setSelected(new Set(ids))}
          onAction={(action) => bulk.mutate({ ids: chosen.map((r) => r.id), action }, { onSettled: () => setSelected(new Set()) })}
        />
      )}
      <RuleGroups rules={shown} programs={programs} catalog={catalog} versionId={versionId} readOnly={readOnly} showEmpty={!narrowed} selected={selected} onSelect={select} />
      {!shown.length &&
        (query.trim() ? (
          <p className="text-sm text-muted-foreground">
            No policy rules match “{query.trim()}”.{' '}
            <Button variant="link" className="h-auto p-0" onClick={() => setQuery('')}>
              Clear the search
            </Button>
          </p>
        ) : filterCount(filters) ? (
          <p className="text-sm text-muted-foreground">
            No policy rules match these filters.{' '}
            <Button variant="link" className="h-auto p-0" onClick={() => setFilters(NO_FILTERS)}>
              Clear filters
            </Button>
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">Nothing left here. Well done.</p>
        ))}
    </div>
  );
}
