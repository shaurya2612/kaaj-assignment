/**
 * The inputs in one row of a table rule (D-058): a range ("from"/"to", empty for no limit), one value
 * (a list when the question has fixed options), and the most allowed, or "Not offered".
 */
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Option } from '@/lib/catalog';
import type { Matcher } from './lookup-edit';

const num = (raw: string) => (raw === '' ? null : Number(raw));
const shown = (n: number | null) => (n === null || !Number.isFinite(n) ? '' : n);

type CellProps = { matcher: Matcher; label: string; options: Option[] | null; onChange: (m: Matcher) => void };

export function ConditionCell({ matcher, label, options, onChange }: CellProps) {
  if ('between' in matcher) {
    const [from, to] = matcher.between;
    return (
      <div className="flex items-center gap-1.5">
        <Input aria-label={`${label} from`} type="number" step="any" placeholder="no limit" className="h-8 w-24" value={shown(from)} onChange={(e) => onChange({ between: [num(e.target.value), to] })} />
        <span className="text-muted-foreground">to</span>
        <Input aria-label={`${label} to`} type="number" step="any" placeholder="no limit" className="h-8 w-24" value={shown(to)} onChange={(e) => onChange({ between: [from, num(e.target.value)] })} />
      </div>
    );
  }
  if (options?.length) {
    return (
      <Select value={String(matcher.eq)} onValueChange={(v) => onChange({ eq: v })}>
        <SelectTrigger aria-label={label} className="h-8 w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }
  return <Input aria-label={label} className="h-8 w-32" value={String(matcher.eq)} onChange={(e) => onChange({ eq: e.target.value })} />;
}

type MaxProps = { max: number | null; label: string; onChange: (max: number | null) => void };

export function MaxCell({ max, label, onChange }: MaxProps) {
  const notOffered = max === null;
  return (
    <div className="flex items-center gap-3">
      <Input
        aria-label={label}
        type="number"
        step="any"
        className="h-8 w-24"
        disabled={notOffered}
        value={shown(max)}
        onChange={(e) => onChange(e.target.value === '' ? Number.NaN : Number(e.target.value))}
      />
      <label className="flex items-center gap-1.5 text-sm whitespace-nowrap">
        <Checkbox checked={notOffered} onCheckedChange={(c) => onChange(c === true ? null : Number.NaN)} />
        Not offered
      </label>
    </div>
  );
}
