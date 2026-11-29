/**
 * "Filters" on the policy rules (D-061): narrow by program, how strict, review status and whether the
 * checks flagged it. Each choice shows how many rules it has; changes apply as they're ticked.
 */
import { SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import type { Program, ReviewRule } from '@/lib/api-types';
import { STATUS_LABEL } from './rule-parts';
import { checkStateOf, EVERY_DEAL, filterCount, NO_FILTERS, programOf, toggle, type RuleFilters } from './rule-filters';
import { SEVERITY } from './rule-text';

type Props = { rules: ReviewRule[]; programs: Program[]; value: RuleFilters; onChange: (f: RuleFilters) => void };
type Group = { key: keyof RuleFilters; title: string; options: { value: string; label: string }[]; of: (r: ReviewRule) => string };

export function RuleFilterDialog({ rules, programs, value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const count = filterCount(value);
  // Without programs every rule is for every deal, so there's nothing to pick.
  const all: Group[] = [
    { key: 'programs', title: 'Program', of: programOf, options: [{ value: EVERY_DEAL, label: 'For every deal' }, ...programs.map((p) => ({ value: p.key, label: p.name }))] },
    { key: 'severities', title: 'How strict', of: (r) => r.severity, options: Object.entries(SEVERITY).map(([v, s]) => ({ value: v, label: s.label })) },
    { key: 'statuses', title: 'Review status', of: (r) => r.reviewStatus, options: Object.entries(STATUS_LABEL).map(([v, label]) => ({ value: v, label })) },
    { key: 'checks', title: 'Checks', of: checkStateOf, options: [{ value: 'flagged', label: 'Flagged by checks' }, { value: 'clear', label: 'No flags' }] },
  ];
  const groups = programs.length ? all : all.filter((g) => g.key !== 'programs');

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)} aria-label={count ? `Filters, ${count} set` : 'Filters'}>
        <SlidersHorizontal className="size-4" />
        Filters
        {count > 0 && <span aria-hidden className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{count}</span>}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Filter policy rules</DialogTitle>
            <DialogDescription>Show only the policy rules you tick. Leave a group empty to show all of it.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-5 sm:grid-cols-2">
            {groups.map((g) => (
              <fieldset key={g.key} className="space-y-2">
                <legend className="mb-2 text-sm font-medium">{g.title}</legend>
                {g.options.map((o) => {
                  const id = `filter-${g.key}-${o.value}`;
                  const n = rules.filter((r) => g.of(r) === o.value).length;
                  return (
                    <div key={o.value} className="flex items-center gap-2">
                      <Checkbox
                        id={id}
                        checked={(value[g.key] as string[]).includes(o.value)}
                        onCheckedChange={(on) => onChange(toggle(value, g.key, o.value as never, on === true))}
                      />
                      <Label htmlFor={id} className="font-normal">
                        {o.label} <span className="text-muted-foreground">{n}</span>
                      </Label>
                    </div>
                  );
                })}
              </fieldset>
            ))}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => onChange(NO_FILTERS)} disabled={!count}>
              Clear filters
            </Button>
            <Button onClick={() => setOpen(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
