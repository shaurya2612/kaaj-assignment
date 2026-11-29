/**
 * A table rule laid out as a table to read (D-093): one row per line of the rule, or, when the table
 * has one list column (equipment type) and one range column (model year), the list values as
 * columns, the way lender PDFs print term tables. Each cell is the most allowed, or "Not offered".
 */
import type { LookupTable } from '../lookup-table';
import { fieldLabel, formatBare, formatValue } from './format-value';
import type { RenderVocabulary } from './vocabulary';

type Matcher = LookupTable['rows'][number]['when'][number];

export type LookupGrid = {
  /** "Term: the most allowed". */
  title: string;
  header: string[];
  rows: string[][];
};

const MAX_PIVOT_COLUMNS = 5;

export function matcherText(m: Matcher, dim: string, vocab: RenderVocabulary): string {
  if ('eq' in m) return formatValue(m.eq, dim, vocab);
  const [lo, hi] = m.between;
  if (lo !== null && hi !== null) return `${formatBare(lo, dim)}–${formatValue(hi, dim, vocab)}`;
  if (lo !== null) return `${formatValue(lo, dim, vocab)} or more`;
  return hi !== null ? `up to ${formatValue(hi, dim, vocab)}` : 'any';
}

const maxText = (max: number | null, field: string, vocab: RenderVocabulary) => (max === null ? 'Not offered' : formatValue(max, field, vocab));

/** The dim whose values become columns: exact values only, 2–5 of them, each pair of values in one row only. */
function pivotDim(table: LookupTable): number | null {
  if (table.dims.length !== 2) return null;
  for (const p of [0, 1]) {
    const values = table.rows.map((r) => r.when[p]!);
    if (!values.every((m) => 'eq' in m)) continue;
    const distinct = new Set(values.map((m) => String((m as { eq: unknown }).eq)));
    const pairs = new Set(table.rows.map((r) => JSON.stringify(r.when)));
    if (distinct.size >= 2 && distinct.size <= MAX_PIVOT_COLUMNS && pairs.size === table.rows.length) return p;
  }
  return null;
}

export function lookupGrid(field: string, table: LookupTable, vocab: RenderVocabulary): LookupGrid {
  const title = `${fieldLabel(field, vocab)}: the most allowed`;
  const p = pivotDim(table);
  if (p === null) {
    return {
      title,
      header: [...table.dims.map((d) => fieldLabel(d, vocab)), 'Most allowed'],
      rows: table.rows.map((r) => [...r.when.map((m, i) => matcherText(m, table.dims[i]!, vocab)), maxText(r.max, field, vocab)]),
    };
  }
  const q = 1 - p;
  const [colDim, rowDim] = [table.dims[p]!, table.dims[q]!];
  const columns = [...new Set(table.rows.map((r) => matcherText(r.when[p]!, colDim, vocab)))];
  const rowKeys = [...new Set(table.rows.map((r) => JSON.stringify(r.when[q])))];
  const rows = rowKeys.map((key) => {
    const matcher = JSON.parse(key) as Matcher;
    const cells = columns.map((col) => {
      const row = table.rows.find((r) => JSON.stringify(r.when[q]) === key && matcherText(r.when[p]!, colDim, vocab) === col);
      // No line for this pair: the system can't tell, and asks an underwriter.
      return row ? maxText(row.max, field, vocab) : '—';
    });
    return [matcherText(matcher, rowDim, vocab), ...cells];
  });
  return { title, header: [fieldLabel(rowDim, vocab), ...columns], rows };
}
