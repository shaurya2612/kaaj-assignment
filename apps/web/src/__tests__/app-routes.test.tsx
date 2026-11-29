import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { stubApi } from '../../test/render';
import { LENDERS } from '../../test/lenders';
import { reviewApi } from '../../test/version';
import { AppRoutes } from '../app-routes';

const at = (route: string) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[route]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('AppRoutes', () => {
  it('opens the upload page at the root, and sends unknown paths there', async () => {
    stubApi({ 'GET /lenders': [], 'GET /documents': [] });
    at('/nowhere');
    expect(await screen.findByRole('heading', { name: 'Add a lender policy' })).toBeInTheDocument();
  });

  it('opens a version for review', async () => {
    stubApi(reviewApi());
    at('/versions/v1');
    expect(await screen.findByRole('heading', { name: 'Cedar Medical Finance' })).toBeInTheDocument();
  });

  it('opens the lenders list and a lender’s page', async () => {
    stubApi({ 'GET /lenders': LENDERS });
    at('/lenders');
    expect(await screen.findByRole('heading', { name: 'Lenders' })).toBeInTheDocument();
  });

  it('opens one lender', async () => {
    stubApi({ 'GET /lenders': LENDERS });
    at('/lenders/l1');
    expect(await screen.findByRole('heading', { name: 'Harbor Point Leasing' })).toBeInTheDocument();
  });
});
