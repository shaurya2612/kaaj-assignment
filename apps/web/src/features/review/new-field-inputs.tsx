/** The few things needed to add a new question: what it's about, its name, its wording, its answer. */
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { GROUPS, type Group, type NewFieldForm } from './new-rule';

const ANSWERS: Record<NewFieldForm['inputType'], string> = { number: 'A number', currency: 'An amount in dollars', boolean: 'Yes or no' };

export function NewFieldInputs({ value, onChange }: { value: NewFieldForm; onChange: (v: NewFieldForm) => void }) {
  const set = (part: Partial<NewFieldForm>) => onChange({ ...value, ...part });
  return (
    <fieldset className="grid gap-3 rounded-md border p-3 sm:grid-cols-2">
      <legend className="px-1 text-sm font-medium">New question</legend>
      <div className="space-y-1.5">
        <Label htmlFor="nf-group">About</Label>
        <Select value={value.group} onValueChange={(g) => set({ group: g as Group })}>
          <SelectTrigger id="nf-group" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(GROUPS).map(([k, label]) => (
              <SelectItem key={k} value={k}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="nf-answer">Answer</Label>
        <Select value={value.inputType} onValueChange={(t) => set({ inputType: t as NewFieldForm['inputType'] })}>
          <SelectTrigger id="nf-answer" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(ANSWERS).map(([k, label]) => (
              <SelectItem key={k} value={k}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="nf-label">Short name</Label>
        <Input id="nf-label" placeholder="e.g. Largest open judgment" value={value.label} onChange={(e) => set({ label: e.target.value })} />
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="nf-question">Question to ask the applicant</Label>
        <Input id="nf-question" placeholder="e.g. What is the largest open judgment against the guarantor?" value={value.question} onChange={(e) => set({ question: e.target.value })} />
      </div>
    </fieldset>
  );
}
