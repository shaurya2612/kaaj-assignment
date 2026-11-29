import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { renderApp } from '../../../../test/render';
import { rule } from '../../../../test/version';
import { changedCells, isLookup, LookupView } from '../lookup-view';

const catalog = buildCatalog(FIELDS, TAXONOMY);
const table = (newMax: number | null) =>
  rule({
    id: 't',
    operator: 'lookup',
    field: 'loan.amount',
    severity: 'hard',
    value: {
      dims: ['business.years_in_business'],
      rows: [
        { when: [{ between: [3, null] }], max: newMax },
        { when: [{ between: [null, 2] }], max: null },
      ],
    },
  });

describe('LookupView', () => {
  it('shows a table rule as a table, with Not offered where the lender doesn’t lend', () => {
    const r = table(60000);
    if (!isLookup(r)) throw new Error('not a table rule');
    renderApp(<LookupView rule={r} vocab={catalog.vocab} />);
    const grid = screen.getByRole('table');
    expect(within(grid).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Years in business', 'Most allowed']);
    expect(within(grid).getAllByRole('row')[1]).toHaveTextContent(/3 years or more\$60/);
    expect(within(grid).getByText('Not offered')).toHaveClass('text-muted-foreground');
  });
});

describe('changedCells', () => {
  it('finds the cells that changed between two tables of the same shape', () => {
    const [before, after] = [table(60000), table(72000)];
    if (!isLookup(before) || !isLookup(after)) throw new Error('not a table rule');
    expect([...changedCells(before, after, catalog.vocab)]).toEqual(['0:1']);
  });
});
