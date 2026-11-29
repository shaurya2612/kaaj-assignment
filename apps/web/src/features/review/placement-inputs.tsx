/** How strict a new requirement is, and whether it's for every deal or one program. */
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { Program } from '@/lib/api-types';

const ALL = '__all';

type Placement = { severity: 'hard' | 'soft'; program: string | null };
type Props = Placement & { programs: Program[]; onChange: (part: Partial<Placement>) => void };

export function PlacementInputs({ severity, program, programs, onChange }: Props) {
  return (
    <div className="flex flex-wrap gap-4">
      <ToggleGroup type="single" variant="outline" value={severity} onValueChange={(v) => v && onChange({ severity: v as 'hard' | 'soft' })} aria-label="How strict">
        <ToggleGroupItem value="hard">Required</ToggleGroupItem>
        <ToggleGroupItem value="soft">Preferred</ToggleGroupItem>
      </ToggleGroup>
      <Select value={program ?? ALL} onValueChange={(v) => onChange({ program: v === ALL ? null : v })}>
        <SelectTrigger aria-label="Applies to" className="w-56">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>For every deal</SelectItem>
          {programs.map((p) => (
            <SelectItem key={p.key} value={p.key}>
              {p.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
