/**
 * The table editor for a lookup rule (D-058): one row per band, with its conditions and the most
 * allowed, plus adding and removing rows. Rows that cover the same values are pointed out, because
 * the first matching row wins.
 */
import type { LookupTable } from '@lender-match/core';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { Catalog } from '@/lib/catalog';
import { ConditionCell, MaxCell } from './lookup-cells';
import { addRow, overlaps, removeRow, setMatcher, setRow } from './lookup-edit';

type Props = { table: LookupTable; field: string; catalog: Catalog; onChange: (t: LookupTable) => void };

const unitOf = (catalog: Catalog, key: string) => {
  const f = catalog.field(key);
  if (f?.inputType === 'currency') return ' ($)';
  return f?.unit && f.unit !== 'USD' && f.unit !== 'ratio' ? ` (${f.unit})` : '';
};

export function LookupEditor({ table, field, catalog, onChange }: Props) {
  const label = (key: string) => catalog.field(key)?.label ?? key;
  const maxLabel = `${label(field)} at most${unitOf(catalog, field)}`;
  const clashes = overlaps(table);
  return (
    <div className="space-y-2">
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {table.dims.map((d) => (
                <TableHead key={d}>
                  {label(d)}
                  {unitOf(catalog, d)}
                </TableHead>
              ))}
              <TableHead>{maxLabel}</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {table.rows.map((row, i) => (
              <TableRow key={i}>
                {row.when.map((m, k) => (
                  <TableCell key={k}>
                    <ConditionCell
                      matcher={m}
                      label={`Row ${i + 1} ${label(table.dims[k]!)}`}
                      options={catalog.options(table.dims[k]!)}
                      onChange={(next) => onChange(setRow(table, i, setMatcher(row, k, next)))}
                    />
                  </TableCell>
                ))}
                <TableCell>
                  <MaxCell max={row.max} label={`Row ${i + 1} ${maxLabel}`} onChange={(max) => onChange(setRow(table, i, { ...row, max }))} />
                </TableCell>
                <TableCell>
                  <Button type="button" size="icon" variant="ghost" aria-label={`Remove row ${i + 1}`} disabled={table.rows.length === 1} onClick={() => onChange(removeRow(table, i))}>
                    <Trash2 className="size-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Button type="button" size="sm" variant="ghost" onClick={() => onChange(addRow(table))}>
        <Plus className="size-4" />
        Add a row
      </Button>
      {clashes.map(([a, b]) => (
        <p key={`${a}-${b}`} className="text-sm text-flag">
          Rows {a} and {b} both cover some of the same values. Row {a} is used for those, so check where one should stop.
        </p>
      ))}
    </div>
  );
}
