/**
 * A table rule shown as a table (D-093), on rule cards and in the Final review: the most allowed for
 * each line, "Not offered" where the lender doesn't lend. Cells that changed can be highlighted.
 */
import { lookupGrid, type RenderVocabulary } from '@lender-match/core/browser';
import type { Rule } from '@lender-match/core';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';

type LookupRule = Extract<Rule, { operator: 'lookup' }>;
export const isLookup = (rule: Rule): rule is LookupRule => rule.operator === 'lookup';

/** Positions ("row:col") whose text differs between two tables of the same shape; empty otherwise. */
export function changedCells(before: LookupRule, after: LookupRule, vocab: RenderVocabulary): Set<string> {
  const a = lookupGrid(before.field, before.value, vocab);
  const b = lookupGrid(after.field, after.value, vocab);
  const out = new Set<string>();
  if (a.rows.length !== b.rows.length || a.header.join() !== b.header.join()) return out;
  b.rows.forEach((row, i) => row.forEach((cell, j) => cell !== a.rows[i]![j] && out.add(`${i}:${j}`)));
  return out;
}

type Props = { rule: LookupRule; vocab: RenderVocabulary; highlight?: Set<string>; className?: string };

export function LookupView({ rule, vocab, highlight, className }: Props) {
  const grid = lookupGrid(rule.field, rule.value, vocab);
  return (
    <div className={cn('overflow-x-auto rounded-md border bg-card', className)}>
      <Table aria-label={grid.title}>
        <TableHeader>
          <TableRow>
            {grid.header.map((h, j) => (
              <TableHead key={j} className="h-8 text-xs whitespace-normal">
                {h}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {grid.rows.map((row, i) => (
            <TableRow key={i}>
              {row.map((cell, j) => (
                <TableCell
                  key={j}
                  className={cn(
                    'py-1.5 text-sm',
                    j === 0 && 'font-medium',
                    cell === 'Not offered' && 'text-muted-foreground',
                    highlight?.has(`${i}:${j}`) && 'bg-primary/15 font-semibold text-foreground',
                  )}
                >
                  {cell}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
