/**
 * The lender field (D-051): typing suggests existing lenders, so a re-issued guide lands on its lender
 * as a policy update; a name that isn't there yet can be added as a new lender.
 */
import { useQuery } from '@tanstack/react-query';
import { Building2, Check, ChevronsUpDown, Plus } from 'lucide-react';
import { useState } from 'react';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { api, type LenderChoice } from '@/lib/api';
import { cn } from '@/lib/utils';

type Props = { value: LenderChoice | null; onChange(value: LenderChoice | null): void; id?: string };

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function LenderPicker({ value, onChange, id }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const lenders = useQuery({ queryKey: ['lenders'], queryFn: api.lenders });
  const typed = search.trim();
  const exact = lenders.data?.some((l) => sameName(l.name, typed));
  const pick = (choice: LenderChoice | null) => {
    onChange(choice);
    setOpen(false);
    setSearch('');
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          className="flex h-11 w-full items-center gap-2.5 rounded-lg border border-input bg-card px-3 text-left text-sm shadow-xs transition-colors hover:border-ring/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <Building2 className="size-4 shrink-0 text-muted-foreground" />
          <span className={cn('flex-1 truncate', !value && 'text-muted-foreground')}>{value ? value.name : 'Search lenders or add a new one'}</span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
        <Command>
          <CommandInput placeholder="Lender name" value={search} onValueChange={setSearch} />
          <CommandList>
            <CommandEmpty>{lenders.isLoading ? 'Loading lenders…' : 'No lenders yet. Type a name to add one.'}</CommandEmpty>
            {!!lenders.data?.length && (
              <CommandGroup heading="Existing lenders">
                {lenders.data.map((l) => (
                  <CommandItem key={l.id} value={l.name} onSelect={() => pick({ kind: 'existing', id: l.id, name: l.name })}>
                    <Check className={cn('size-4', value?.kind === 'existing' && value.id === l.id ? 'opacity-100' : 'opacity-0')} />
                    <span className="flex-1 truncate">{l.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {l.publishedVersion ? 'Has a live policy' : 'No live policy yet'}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {typed && !exact && (
              <CommandGroup heading="New lender" forceMount>
                <CommandItem value={`new:${typed}`} forceMount onSelect={() => pick({ kind: 'new', name: typed })}>
                  <Plus className="size-4" />
                  Add “{typed}”
                </CommandItem>
              </CommandGroup>
            )}
            {value && (
              <CommandGroup forceMount>
                <CommandItem value="clear-choice" forceMount onSelect={() => pick(null)} className="text-muted-foreground">
                  Clear, and use the name printed in the document
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
