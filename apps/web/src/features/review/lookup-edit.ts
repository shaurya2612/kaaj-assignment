/**
 * Editing a lookup table (D-058), e.g. Northwind's longest term by equipment age: each row's
 * conditions (a range, or one value) and its most-allowed value, or "not offered" (`max: null`).
 * Pure helpers; the editor and its checks build on them.
 */
import type { LookupTable } from '@lender-match/core';

export type Matcher = LookupTable['rows'][number]['when'][number];
export type Row = LookupTable['rows'][number];

export const setRow = (t: LookupTable, i: number, row: Row): LookupTable => ({ ...t, rows: t.rows.map((r, j) => (j === i ? row : r)) });

export const setMatcher = (row: Row, k: number, m: Matcher): Row => ({ ...row, when: row.when.map((x, j) => (j === k ? m : x)) });

/** A new row after the last one, shaped like it, with open ranges and no value yet. */
export function addRow(t: LookupTable): LookupTable {
  const last = t.rows.at(-1)!;
  const when = last.when.map((m): Matcher => ('between' in m ? { between: [null, null] } : { eq: m.eq }));
  return { ...t, rows: [...t.rows, { when, max: Number.NaN }] };
}

export const removeRow = (t: LookupTable, i: number): LookupTable => ({ ...t, rows: t.rows.filter((_r, j) => j !== i) });

const lo = (m: Matcher) => ('between' in m ? (m.between[0] ?? -Infinity) : NaN);
const hi = (m: Matcher) => ('between' in m ? (m.between[1] ?? Infinity) : NaN);
const sameValue = (a: Matcher, b: Matcher) => 'eq' in a && 'eq' in b && a.eq === b.eq;
const meets = (a: Matcher, b: Matcher) => sameValue(a, b) || ('between' in a && 'between' in b && lo(a) <= hi(b) && lo(b) <= hi(a));

/** Pairs of rows (1-based) whose conditions both hold for some application; the first row wins there. */
export function overlaps(t: LookupTable): [number, number][] {
  const out: [number, number][] = [];
  t.rows.forEach((a, i) =>
    t.rows.slice(i + 1).forEach((b, d) => {
      if (a.when.every((m, k) => meets(m, b.when[k]!))) out.push([i + 1, i + d + 2]);
    }),
  );
  return out;
}

/** What stops the table being saved, in words, or null. */
export function tableProblem(t: LookupTable): string | null {
  for (const [i, row] of t.rows.entries()) {
    const n = i + 1;
    if (row.max !== null && !Number.isFinite(row.max)) return `Row ${n}: enter the most allowed, or mark it “Not offered”.`;
    for (const m of row.when) {
      if ('between' in m && m.between.some((x) => x !== null && !Number.isFinite(x))) return `Row ${n}: enter a number, or leave it empty for no limit.`;
      if ('between' in m && lo(m) > hi(m)) return `Row ${n}: “from” must not be more than “to”.`;
      if ('eq' in m && m.eq === '') return `Row ${n}: choose a value.`;
    }
  }
  return null;
}
