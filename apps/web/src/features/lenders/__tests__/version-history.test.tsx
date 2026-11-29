import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LENDERS } from '../../../../test/lenders';
import { renderApp } from '../../../../test/render';
import { draftState } from '../draft-state';
import { VersionHistory } from '../version-history';

describe('VersionHistory', () => {
  it('lists each version with its status, origin and a link to open it', () => {
    const harbor = LENDERS[1]!;
    renderApp(<VersionHistory versions={harbor.versions} state={draftState(harbor)} />);
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(3);
    expect(within(rows[0]!).getByText('Draft in review')).toBeInTheDocument();
    expect(within(rows[0]!).getByText('Copied from version 2')).toBeInTheDocument();
    expect(within(rows[0]!).getByText(/^Started/)).toBeInTheDocument();
    expect(within(rows[1]!).getByText('Used for matching')).toBeInTheDocument();
    expect(within(rows[1]!).getByText(/^Published/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open version 3' })).toHaveTextContent('Review');
    expect(screen.getByRole('link', { name: 'Open version 2' })).toHaveAttribute('href', '/lenders/versions/h2');
    expect(screen.getByRole('link', { name: 'Open version 1' })).toHaveTextContent('View');
  });
});
