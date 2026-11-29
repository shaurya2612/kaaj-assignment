import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { LENDERS } from '../../test/lenders';
import { stubApi } from '../../test/render';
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
  it('opens the landing page at the root, and sends unknown paths there', async () => {
    at('/');
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Match every loan request to the lenders that will fund it, and see why.',
      }),
    ).toBeInTheDocument();

    at('/nowhere');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(2);
  });

  it('opens the lenders list and upload pages inside the lender portal', async () => {
    stubApi({ 'GET /lenders': LENDERS, 'GET /documents': [] });
    at('/lenders');
    expect(await screen.findByRole('heading', { name: 'Lenders' })).toBeInTheDocument();

    at('/lenders/upload');
    expect(await screen.findByRole('heading', { name: 'Add a lender policy' })).toBeInTheDocument();
  });

  it('opens an upload status page inside the lender portal', async () => {
    const now = new Date().toISOString();
    stubApi({
      'GET /documents/d1': {
        id: 'd1',
        filename: 'guide.pdf',
        lenderName: 'Harbor Point Leasing',
        pageCount: 2,
        uploadedAt: now,
        runs: [{ id: 'r1', status: 'extracting', error: null, createdAt: now, startedAt: now, finishedAt: null, draftVersionId: null }],
      },
    });
    at('/lenders/uploads/d1');
    expect(await screen.findByRole('heading', { name: 'Harbor Point Leasing' })).toBeInTheDocument();
  });

  it('opens one lender and a version for review inside the lender portal', async () => {
    stubApi({ 'GET /lenders': LENDERS });
    at('/lenders/l1');
    expect(await screen.findByRole('heading', { name: 'Harbor Point Leasing' })).toBeInTheDocument();

    stubApi(reviewApi());
    at('/lenders/versions/v1');
    expect(await screen.findByRole('heading', { name: 'Cedar Medical Finance' })).toBeInTheDocument();
  });

  it('opens the business portal list and create pages', async () => {
    stubApi({
      'GET /businesses': [],
      'GET /taxonomy': { industries: [], equipmentTypes: [] },
      'GET /form-fields?scope=profile&tier=core': [],
    });
    at('/businesses');
    expect(await screen.findByRole('heading', { name: 'Businesses' })).toBeInTheDocument();

    at('/businesses/new');
    expect(await screen.findByRole('heading', { name: 'Add a business' })).toBeInTheDocument();
  });
});
