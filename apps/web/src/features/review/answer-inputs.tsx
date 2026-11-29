/**
 * What the answer to the chosen question must be: the comparisons that suit it, then the amount
 * (labelled by its unit; ratios are typed as percentages) or the list of choices.
 */
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { Field } from '@/lib/api-types';
import type { Option } from '@/lib/catalog';
import { CodePicker } from './code-picker';
import { amountLabel, CHECK_WORDS, checksFor, type Check, type NewRuleForm } from './new-rule';

type Answer = Pick<NewRuleForm, 'check' | 'number' | 'codes'>;
type Props = Answer & { field: Pick<Field, 'inputType' | 'unit'> | undefined; options: Option[]; onChange: (part: Partial<Answer>) => void };

export function AnswerInputs({ check, number, codes, field, options, onChange }: Props) {
  const scale = field?.unit === 'ratio' ? 100 : 1;
  const label = amountLabel(field);
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label>The answer</Label>
        <ToggleGroup type="single" variant="outline" value={check ?? ''} onValueChange={(v) => onChange({ check: (v || null) as Check | null })}>
          {checksFor(field?.inputType).map((c) => (
            <ToggleGroupItem key={c} value={c}>
              {CHECK_WORDS[c]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      {(check === 'min' || check === 'max') && (
        <div className="w-48 space-y-1.5">
          <Label htmlFor="nr-amount">{label}</Label>
          <Input
            id="nr-amount"
            type="number"
            step="any"
            value={Number.isFinite(number) ? number * scale : ''}
            onChange={(e) => onChange({ number: e.target.value === '' ? Number.NaN : Number(e.target.value) / scale })}
          />
        </div>
      )}
      {(check === 'in' || check === 'not_in') && <CodePicker value={codes} options={options} onChange={(next) => onChange({ codes: next })} />}
    </div>
  );
}
