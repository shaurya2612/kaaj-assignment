import { describe, expect, it } from 'vitest';
import { LookupTable } from '../../lookup-table';
import { lookupGrid, matcherText } from '../lookup-grid';
import { vocabularyFrom } from '../vocabulary';

const vocab = vocabularyFrom(
  {
    'loan.term_months': { label: 'Term', inputType: 'number', unit: 'months' },
    'equipment.year': { label: 'Model year', inputType: 'number', unit: null },
    'equipment.type': { label: 'Equipment type', inputType: 'select', unit: null },
    'equipment.mileage': { label: 'Mileage', inputType: 'number', unit: 'miles' },
  },
  { dump_single: 'Dump truck, single axle', dump_tandem: 'Dump truck, tandem axle or more' },
);
const year = (lo: number | null, hi: number | null) => ({ between: [lo, hi] as [number | null, number | null] });

describe('lookupGrid', () => {
  it('puts the list values in columns, like the lender’s term table', () => {
    const rows = [
      [year(2021, null), 60, 60],
      [year(2019, 2020), 48, 48],
      [year(2015, 2018), null, 36],
    ].flatMap(([y, single, tandem]) => [
      { when: [{ eq: 'dump_single' }, y as never], max: single as number | null },
      { when: [{ eq: 'dump_tandem' }, y as never], max: tandem as number | null },
    ]);
    const grid = lookupGrid('loan.term_months', LookupTable.parse({ dims: ['equipment.type', 'equipment.year'], rows }), vocab);
    expect(grid.title).toBe('Term: the most allowed');
    expect(grid.header).toEqual(['Model year', 'Dump truck, single axle', 'Dump truck, tandem axle or more']);
    expect(grid.rows).toEqual([
      ['2021 or more', '60 months', '60 months'],
      ['2019–2020', '48 months', '48 months'],
      ['2015–2018', 'Not offered', '36 months'],
    ]);
  });

  it('marks a pair the table has no line for', () => {
    const table = LookupTable.parse({
      dims: ['equipment.type', 'equipment.year'],
      rows: [
        { when: [{ eq: 'dump_single' }, year(2021, null)], max: 60 },
        { when: [{ eq: 'dump_tandem' }, year(2019, 2020)], max: 48 },
      ],
    });
    expect(lookupGrid('loan.term_months', table, vocab).rows).toEqual([
      ['2021 or more', '60 months', '—'],
      ['2019–2020', '—', '48 months'],
    ]);
  });

  it('lists one row per line when there is nothing to put in columns', () => {
    const table = LookupTable.parse({ dims: ['equipment.year', 'equipment.mileage'], rows: [{ when: [year(2020, null), year(null, 100000)], max: 60 }] });
    expect(lookupGrid('loan.term_months', table, vocab)).toMatchObject({
      header: ['Model year', 'Mileage', 'Most allowed'],
      rows: [['2020 or more', 'up to 100,000 miles', '60 months']],
    });
  });
});

describe('matcherText', () => {
  it('says ranges and values in words', () => {
    expect(matcherText(year(2015, 2018), 'equipment.year', vocab)).toBe('2015–2018');
    expect(matcherText(year(null, 2014), 'equipment.year', vocab)).toBe('up to 2014');
    expect(matcherText({ eq: 'dump_single' }, 'equipment.type', vocab)).toBe('Dump truck, single axle');
  });
});
