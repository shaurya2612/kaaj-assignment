/** Dynamic plain-language input rendered from a FieldDefinition (number, money, date, yes/no, state, taxonomy). */
import { US_STATES } from '@lender-match/core/browser';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { Field, Taxonomy } from '@/lib/api-types';
import type { Option } from '@/lib/catalog';
import { TaxonomyPicker } from './taxonomy-picker';

type FieldInputProps = {
  field: Field;
  value: unknown;
  taxonomy?: Taxonomy;
  error?: string;
  onChange: (value: unknown) => void;
};

const STATE_OPTIONS: Option[] = US_STATES.map((code) => ({ value: code, label: code }));

function optionsFor(field: Field, taxonomy?: Taxonomy): Option[] {
  if (field.optionsSource === 'us_states') return STATE_OPTIONS;
  if (field.optionsSource === 'taxonomy:industry') return (taxonomy?.industries ?? []).map((i) => ({ value: i.code, label: i.label }));
  if (field.optionsSource === 'taxonomy:equipment') return (taxonomy?.equipmentTypes ?? []).map((e) => ({ value: e.code, label: e.label }));
  return field.options ?? [];
}

function parseNumeric(raw: string, onChange: (value: unknown) => void) {
  const trimmed = raw.trim();
  if (!trimmed) return onChange(null);
  const n = Number(trimmed);
  if (Number.isFinite(n)) onChange(n);
}

export function FieldInput({ field, value, taxonomy, error, onChange }: FieldInputProps) {
  const id = `field-${field.key.replace(/\./g, '-')}`;
  const isNumeric = field.inputType === 'number' || field.inputType === 'currency' || field.inputType === 'percent';

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-sm font-medium leading-snug">{field.question}</Label>
      {field.inputType === 'boolean' && (
        <ToggleGroup
          id={id}
          type="single"
          variant="outline"
          value={value === true ? 'yes' : value === false ? 'no' : ''}
          onValueChange={(next) => onChange(next === 'yes' ? true : next === 'no' ? false : null)}
          className="justify-start"
        >
          <ToggleGroupItem value="yes" aria-label={`${field.label}: Yes`} className="px-4">Yes</ToggleGroupItem>
          <ToggleGroupItem value="no" aria-label={`${field.label}: No`} className="px-4">No</ToggleGroupItem>
        </ToggleGroup>
      )}
      {isNumeric && (
        <div className="relative flex items-center">
          {field.inputType === 'currency' && <span className="pointer-events-none absolute left-3 text-sm text-muted-foreground">$</span>}
          <Input
            id={id}
            type="number"
            inputMode="decimal"
            step={field.validation?.integer ? 1 : 'any'}
            min={field.validation?.min ?? undefined}
            max={field.validation?.max ?? undefined}
            value={typeof value === 'number' ? String(value) : ''}
            onChange={(e) => parseNumeric(e.target.value, onChange)}
            className={field.inputType === 'currency' ? 'pl-7' : field.unit ? 'pr-16' : undefined}
          />
          {field.unit && field.inputType !== 'currency' && (
            <span className="pointer-events-none absolute right-3 text-xs text-muted-foreground">{field.unit}</span>
          )}
        </div>
      )}
      {field.inputType === 'date' && (
        <Input id={id} type="date" value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value || null)} />
      )}
      {field.inputType === 'select' && (
        <TaxonomyPicker id={id} options={optionsFor(field, taxonomy)} value={typeof value === 'string' ? value : null} onChange={onChange} />
      )}
      {field.inputType === 'text' && (
        <Input id={id} type="text" value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value || null)} />
      )}
      {field.helpText && <p className="text-xs text-muted-foreground">{field.helpText}</p>}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
