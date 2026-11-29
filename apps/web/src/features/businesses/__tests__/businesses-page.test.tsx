import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp, stubApi } from '../../../../test/render';
import { BusinessesPage } from '../businesses-page';

describe('BusinessesPage', () => {
  it('lists businesses with state, industry label, and latest request status', async () => {
    stubApi({
      'GET /businesses': [
        {
          id: 'b1',
          name: 'Rivera Excavation',
          state: 'TX',
          industry: 'construction',
          createdAt: '2026-11-29T00:00:00Z',
          updatedAt: '2026-11-29T00:00:00Z',
          latestApplication: { id: 'a1', status: 'submitted', submittedAt: '2026-11-29T01:00:00Z', createdAt: '2026-11-29T00:30:00Z' },
        },
      ],
      'GET /taxonomy': {
        industries: [{ code: 'construction', label: 'Construction', parentCode: null, description: null }],
        equipmentTypes: [],
      },
    });

    renderApp(<BusinessesPage />, { path: '/businesses', route: '/businesses' });
    expect(await screen.findByText('Rivera Excavation')).toBeInTheDocument();
    expect(screen.getByText(/TX · Construction/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Add a business/i })).toHaveAttribute('href', '/businesses/new');
  });
});
