/** A list of choices (industries, equipment, states): remove one, or search and add another. */
import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { Option } from '@/lib/catalog';

type Props = { value: string[]; options: Option[]; onChange: (value: string[]) => void };

export function CodePicker({ value, options, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const label = (code: string) => options.find((o) => o.value === code)?.label ?? code;
  const available = options.filter((o) => !value.includes(o.value));
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {value.map((code) => (
        <Badge key={code} variant="outline" className="gap-1 py-1 pr-1 pl-2">
          {label(code)}
          <button
            type="button"
            aria-label={`Remove ${label(code)}`}
            onClick={() => onChange(value.filter((c) => c !== code))}
            className="rounded-sm p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-3" />
          </button>
        </Badge>
      ))}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="ghost" size="sm" className="h-7">
            <Plus className="size-3.5" />
            Add
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-72 p-0" align="start">
          <Command>
            <CommandInput placeholder="Search…" />
            <CommandList>
              <CommandEmpty>Nothing matches.</CommandEmpty>
              {available.map((o) => (
                <CommandItem
                  key={o.value}
                  value={o.label}
                  onSelect={() => {
                    onChange([...value, o.value]);
                    setOpen(false);
                  }}
                >
                  {o.label}
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
