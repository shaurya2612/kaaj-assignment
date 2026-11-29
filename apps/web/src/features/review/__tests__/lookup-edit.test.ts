import type { LookupTable } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import { addRow, overlaps, removeRow, setMatcher, setRow, tableProblem } from '../lookup-edit';

/** Northwind's term by equipment age, as read (rows 4 and 5 both cover 12 years). */
const TERM: LookupTable = {
  dims: ['equipment.age_years'],
  rows: [
    { when: [{ between: [0, 3] }], max: 72 },
    { when: [{ between: [4, 7] }], max: 60 },
    { when: [{ between: [8, 10] }], max: 48 },
    { when: [{ between: [11, 12] }], max: 36 },
    { when: [{ between: [12, null] }], max: null },
  ],
};

describe('setRow and setMatcher', () => {
  it('change one row’s range or value and leave the rest', () => {
    const fixed = setRow(TERM, 4, setMatcher(TERM.rows[4]!, 0, { between: [13, null] }));
    expect(fixed.rows[4]).toEqual({ when: [{ between: [13, null] }], max: null });
    expect(fixed.rows.slice(0, 4)).toEqual(TERM.rows.slice(0, 4));
  });
});

describe('addRow and removeRow', () => {
  it('adds an open row shaped like the last, and removes by position', () => {
    const added = addRow(TERM);
    expect(added.rows.at(-1)).toEqual({ when: [{ between: [null, null] }], max: Number.NaN });
    expect(removeRow(added, 5).rows).toEqual(TERM.rows);
    const byState: LookupTable = { dims: ['business.state'], rows: [{ when: [{ eq: 'TX' }], max: 5 }] };
    expect(addRow(byState).rows[1]!.when).toEqual([{ eq: 'TX' }]);
  });
});

describe('overlaps', () => {
  it('finds rows that cover the same values, open ends included', () => {
    expect(overlaps(TERM)).toEqual([[4, 5]]);
    expect(overlaps(setRow(TERM, 4, { when: [{ between: [13, null] }], max: null }))).toEqual([]);
    expect(overlaps({ dims: ['business.state'], rows: [{ when: [{ eq: 'TX' }], max: 1 }, { when: [{ eq: 'TX' }], max: 2 }] })).toEqual([[1, 2]]);
  });
});

describe('tableProblem', () => {
  it('explains what stops a save, by row', () => {
    expect(tableProblem(TERM)).toBeNull();
    expect(tableProblem(addRow(TERM))).toBe('Row 6: enter the most allowed, or mark it “Not offered”.');
    expect(tableProblem(setRow(TERM, 0, { when: [{ between: [5, 3] }], max: 72 }))).toBe('Row 1: “from” must not be more than “to”.');
    expect(tableProblem(setRow(TERM, 0, { when: [{ between: [Number.NaN, 3] }], max: 72 }))).toMatch(/Row 1: enter a number/);
  });
});
