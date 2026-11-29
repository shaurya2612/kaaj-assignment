import { describe, expect, it } from 'vitest';
import { LookupTable } from '../lookup-table';

describe('LookupTable', () => {
  it('parses Citizens construction-equipment terms, with null for "not offered"', () => {
    const result = LookupTable.safeParse({
      dims: ['equipment.type', 'equipment.year'],
      rows: [
        { when: [{ eq: 'construction_medium' }, { between: [2022, null] }], max: 60 },
        { when: [{ eq: 'construction_medium' }, { between: [2018, 2021] }], max: 48 },
        { when: [{ eq: 'construction_light' }, { between: [2006, 2014] }], max: null },
      ],
    });
    expect(result.success).toBe(true);
  });

  it('rejects a row whose condition count does not match the dims', () => {
    const result = LookupTable.safeParse({
      dims: ['equipment.type', 'equipment.year'],
      rows: [{ when: [{ eq: 'x' }], max: 60 }],
    });
    expect(result.error?.issues.map((i) => `${i.path.join('.')}: ${i.message}`)).toEqual([
      'rows.0.when: row has 1 conditions but the table has 2 dims',
    ]);
  });

  it('needs at least one dim and one row', () => {
    expect(LookupTable.safeParse({ dims: [], rows: [] }).success).toBe(false);
  });
});
