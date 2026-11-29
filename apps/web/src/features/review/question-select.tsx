/** Which question a new policy rule checks: an existing one (with its wording), or a new one. */
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Catalog } from '@/lib/catalog';
import { checksFor } from './new-rule';

const NEW = '__new';

export function QuestionSelect({ value, catalog, onChange }: { value: string | null; catalog: Catalog; onChange: (key: string | null) => void }) {
  const askable = catalog.fields.filter((f) => checksFor(f.inputType).length).sort((a, b) => a.label.localeCompare(b.label));
  return (
    <div className="space-y-1.5">
      <Label htmlFor="nr-field">Which question does it check?</Label>
      <Select value={value ?? NEW} onValueChange={(v) => onChange(v === NEW ? null : v)}>
        <SelectTrigger id="nr-field" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NEW}>A new question…</SelectItem>
          <SelectSeparator />
          {askable.map((f) => (
            <SelectItem key={f.key} value={f.key}>
              {f.label}
              {f.status === 'provisional' && <span className="text-muted-foreground"> (new in this draft)</span>}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {value && <p className="text-sm text-muted-foreground">Asks: “{catalog.field(value)?.question}”</p>}
    </div>
  );
}
