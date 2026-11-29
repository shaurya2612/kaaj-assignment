/** The search box above a draft's policy rules (D-095): Escape or the × empties it. */
import { Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function RuleSearchBox({ value, onChange }: { value: string; onChange: (query: string) => void }) {
  return (
    <div className="relative">
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        aria-label="Search policy rules"
        placeholder="Search policy rules: credit score, Tier 2, bankruptcy, a sentence from the PDF…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && onChange('')}
        className="pr-9 pl-9"
      />
      {value && (
        <Button variant="ghost" size="icon" aria-label="Empty the search box" className="absolute top-1/2 right-1 size-7 -translate-y-1/2" onClick={() => onChange('')}>
          <X className="size-4" />
        </Button>
      )}
    </div>
  );
}
