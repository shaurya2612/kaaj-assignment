import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp, stubApi } from '../../../../test/render';
import { NewApplicationPage } from '../new-application-page';

describe('NewApplicationPage', () => {
  it('creates a loan request and starts underwriting when Check lenders is clicked', async () => {
    const calls = stubApi({
      'GET /businesses/b1': { id: 'b1', name: 'Rivera Excavation', answers: {}, applications: [], createdAt: '', updatedAt: '' },
      'GET /form-fields?scope=deal&tier=core': [
        {
          key: 'loan.amount',
          label: 'Loan amount',
          question: 'How much do you want to finance?',
          helpText: null,
          inputType: 'currency',
          unit: 'USD',
          optionsSource: null,
          options: null,
          validation: { min: 1 },
          tier: 'core',
          scope: 'deal',
          enrichableFrom: [],
          derivedFrom: null,
          askWhen: null,
          createdFromDocumentId: null,
        },
      ],
      'GET /taxonomy': { industries: [], equipmentTypes: [] },
      'POST /businesses/b1/applications': { id: 'a1', businessId: 'b1' },
      'POST /applications/a1/submit': { runId: 'r1', hatchetRunId: 'h1' },
    });

    renderApp(<NewApplicationPage />, { path: '/businesses/:id/applications/new', route: '/businesses/b1/applications/new' });
    fireEvent.change(await screen.findByLabelText('How much do you want to finance?'), { target: { value: '120000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check lenders' }));

    expect(await screen.findByText('other page')).toBeInTheDocument();
    expect(calls.some((c) => c.url === '/api/businesses/b1/applications' && c.init?.method === 'POST')).toBe(true);
    expect(calls.some((c) => c.url === '/api/applications/a1/submit' && c.init?.method === 'POST')).toBe(true);
  });
});
