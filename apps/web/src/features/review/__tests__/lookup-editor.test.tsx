import type { LookupTable } from '@lender-match/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { Field } from '@/lib/api-types';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { LookupEditor } from '../lookup-editor';

const extra: Field[] = [
  { ...FIELDS[0]!, key: 'equipment.age_years', label: 'Equipment age', unit: 'years' },
  { ...FIELDS[0]!, key: 'loan.term_months', label: 'Term', unit: 'months' },
];
const catalog = buildCatalog([...FIELDS, ...extra], TAXONOMY);
const TERM: LookupTable = {
  dims: ['equipment.age_years'],
  rows: [
    { when: [{ between: [11, 12] }], max: 36 },
    { when: [{ between: [12, null] }], max: null },
  ],
};

let latest: LookupTable = TERM;
function Harness() {
  const [table, setTable] = useState(TERM);
  latest = table;
  return <LookupEditor table={table} field="loan.term_months" catalog={catalog} onChange={setTable} />;
}

describe('LookupEditor', () => {
  it('shows each band with its limit, and warns about rows that overlap', () => {
    render(<Harness />);
    expect(screen.getByRole('columnheader', { name: 'Equipment age (years)' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Term at most (months)' })).toBeInTheDocument();
    expect(screen.getByLabelText('Row 1 Term at most (months)')).toHaveValue(36);
    expect(screen.getByText(/Rows 1 and 2 both cover some of the same values/)).toBeInTheDocument();
  });

  it('fixes a band, adds and removes rows', async () => {
    render(<Harness />);
    await userEvent.clear(screen.getByLabelText('Row 2 Equipment age from'));
    await userEvent.type(screen.getByLabelText('Row 2 Equipment age from'), '13');
    expect(latest.rows[1]!.when).toEqual([{ between: [13, null] }]);
    expect(screen.queryByText(/both cover/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add a row' }));
    expect(latest.rows).toHaveLength(3);
    await userEvent.click(screen.getByRole('button', { name: 'Remove row 3' }));
    expect(latest.rows).toHaveLength(2);
  });
});
