/**
 * The inline editor for one requirement: required or preferred, the amount or list it checks, or the
 * wording of an underwriter review or document list. Saving re-runs the checks on it (D-050).
 */
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { ReviewRule } from '@/lib/api-types';
import type { Catalog } from '@/lib/catalog';
import { CodePicker } from './code-picker';
import { LookupEditor } from './lookup-editor';
import { draftOf, draftProblem, patchFor, type RuleDraft } from './rule-edit';

const NUMBER_LABELS: Record<string, string[]> = {
  min: ['At least'],
  max: ['At most'],
  between: ['From', 'To'],
  rate_adjustment: ['Rate added from (%)', 'To (%)'],
};

type Props = { rule: ReviewRule; catalog: Catalog; saving: boolean; onSave: (patch: Record<string, unknown>) => void; onCancel: () => void };

export function RuleEditor({ rule, catalog, saving, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState<RuleDraft>(() => draftOf(rule));
  const field = rule.field ? catalog.field(rule.field) : undefined;
  // Ratios are stored as fractions but read as percentages.
  const scale = field?.unit === 'ratio' ? 100 : 1;
  const options = rule.field ? (catalog.options(rule.field) ?? []) : [];
  const problem = draftProblem(draft);
  const set = (part: Partial<RuleDraft>) => setDraft((d) => ({ ...d, ...part }));

  return (
    <form
      className="space-y-4 rounded-md border bg-background p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!problem) onSave(patchFor(rule, draft, options));
      }}
    >
      {draft.severity && (
        <div className="space-y-1.5">
          <Label>How strict</Label>
          <ToggleGroup type="single" variant="outline" value={draft.severity} onValueChange={(v) => v && set({ severity: v as 'hard' | 'soft' })}>
            <ToggleGroupItem value="hard">Required</ToggleGroupItem>
            <ToggleGroupItem value="soft">Preferred</ToggleGroupItem>
          </ToggleGroup>
        </div>
      )}
      {draft.numbers && (
        <div className="flex flex-wrap gap-3">
          {draft.numbers.map((n, i) => (
            <div key={i} className="w-40 space-y-1.5">
              <Label htmlFor={`${rule.id}-n${i}`}>
                {NUMBER_LABELS[rule.operator]?.[i]}
                {field?.inputType === 'currency' ? ' ($)' : scale === 100 ? ' (%)' : ''}
              </Label>
              <Input
                id={`${rule.id}-n${i}`}
                type="number"
                step="any"
                value={Number.isFinite(n) ? n * scale : ''}
                onChange={(e) => set({ numbers: draft.numbers!.map((x, j) => (j === i ? (e.target.value === '' ? Number.NaN : Number(e.target.value) / scale) : x)) })}
              />
            </div>
          ))}
        </div>
      )}
      {draft.codes && (
        <div className="space-y-1.5">
          <Label>{rule.operator === 'in' ? 'Only these' : 'None of these'}</Label>
          <CodePicker value={draft.codes} options={options} onChange={(codes) => set({ codes })} />
        </div>
      )}
      {draft.text !== null && (
        <div className="space-y-1.5">
          <Label htmlFor={`${rule.id}-text`}>{rule.operator === 'require_docs' ? 'Documents needed, one per line' : 'What the underwriter should check'}</Label>
          <Textarea id={`${rule.id}-text`} value={draft.text} onChange={(e) => set({ text: e.target.value })} rows={3} />
        </div>
      )}
      {draft.table && rule.field && <LookupEditor table={draft.table} field={rule.field} catalog={catalog} onChange={(table) => set({ table })} />}
      {problem && <p className="text-sm text-flag">{problem}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={!!problem || saving}>
          Save changes
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
