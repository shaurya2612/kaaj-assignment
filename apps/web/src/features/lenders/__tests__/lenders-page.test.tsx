import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LENDERS } from '../../../../test/lenders';
import { renderApp, stubApi } from '../../../../test/render';
import { LendersPage } from '../lenders-page';

describe('LendersPage', () => {
  it('lists each lender with what’s used for matching and any draft to review', async () => {
    stubApi({ 'GET /lenders': LENDERS });
    renderApp(<LendersPage />);
    const harbor = await screen.findByRole('link', { name: /Harbor Point Leasing/ });
    expect(harbor).toHaveAttribute('href', '/lenders/l1');
    expect(harbor).toHaveTextContent('Version 2 used for matching · 3 versions');
    expect(harbor).toHaveTextContent('Draft 3 to review');
    expect(screen.getByRole('link', { name: /Cedar Medical Finance/ })).toHaveTextContent('No published policy yet · 1 version');
  });

  it('points to the upload page when there are no lenders', async () => {
    stubApi({ 'GET /lenders': [] });
    renderApp(<LendersPage />);
    expect(await screen.findByRole('link', { name: 'Upload a policy' })).toHaveAttribute('href', '/lenders/upload');
  });

  it('says so when the lenders can’t be loaded', async () => {
    stubApi({});
    renderApp(<LendersPage />);
    expect(await screen.findByText('Couldn’t load the lenders. Try refreshing the page.')).toBeInTheDocument();
  });
});
