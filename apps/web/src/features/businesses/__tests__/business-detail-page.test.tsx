import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp, stubApi } from '../../../../test/render';
import { BusinessDetailPage } from '../business-detail-page';

describe('BusinessDetailPage', () => {
  it('renders profile summary, loan requests, and start-a-loan-request link', async () => {
    stubApi({
      'GET /businesses/b1': {
        id: 'b1',
        name: 'Rivera Excavation',
        createdAt: '2026-11-29T00:00:00Z',
        updatedAt: '2026-11-29T00:00:00Z',
        answers: { 'business.state': 'TX', 'guarantor.fico': 715 },
        applications: [
          {
            id: 'a1',
            businessId: 'b1',
            status: 'submitted',
            submittedAt: '2026-11-29T01:00:00Z',
            withdrawnAt: null,
            createdAt: '2026-11-29T00:30:00Z',
            updatedAt: '2026-11-29T01:00:00Z',
            amount: 120000,
            equipmentType: 'construction_equipment_heavy',
          },
        ],
      },
      'GET /form-fields?scope=profile': [
        {
          key: 'guarantor.fico',
          label: 'Guarantor credit score',
          question: 'FICO?',
          helpText: null,
          inputType: 'number',
          unit: null,
          optionsSource: null,
          options: null,
          validation: null,
          tier: 'core',
          scope: 'profile',
          enrichableFrom: [],
          derivedFrom: null,
          askWhen: null,
          createdFromDocumentId: null,
        },
      ],
      'GET /taxonomy': {
        industries: [],
        equipmentTypes: [{ code: 'construction_equipment_heavy', label: 'Heavy Construction', parentCode: null, description: null }],
      },
    });

    renderApp(<BusinessDetailPage />, { path: '/businesses/:id', route: '/businesses/b1' });
    expect(await screen.findByRole('heading', { name: 'Rivera Excavation' })).toBeInTheDocument();
    expect(await screen.findByText('715')).toBeInTheDocument();
    expect(screen.getByText(/\$120,000 · Heavy Construction/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Start a loan request/i })).toHaveAttribute('href', '/businesses/b1/applications/new');
  });
});
