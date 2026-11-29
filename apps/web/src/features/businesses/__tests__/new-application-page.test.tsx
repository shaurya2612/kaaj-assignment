import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { field } from '../../../../test/catalog';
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

  it('asks for the core profile answers the business still lacks, and saves them to the business first', async () => {
    const calls = stubApi({
      'GET /businesses/b1': { id: 'b1', name: 'Rivera Excavation', answers: { 'guarantor.fico': 715 }, applications: [], createdAt: '', updatedAt: '' },
      'GET /form-fields?scope=deal&tier=core': [field('loan.amount', 'Loan amount', 'currency', { question: 'How much do you want to finance?', validation: { min: 1 } })],
      'GET /form-fields?scope=profile&tier=core': [
        field('guarantor.fico', 'Credit score', 'number', { scope: 'profile', question: 'What is the credit score?' }),
        field('credit.recent_contract_count', 'Recent contracts', 'number', { scope: 'profile', question: 'How many recent contracts?' }),
      ],
      'GET /taxonomy': { industries: [], equipmentTypes: [] },
      'PATCH /businesses/b1': { id: 'b1' },
      'POST /businesses/b1/applications': { id: 'a1', businessId: 'b1', status: 'draft' },
      'POST /applications/a1/submit': { runId: 'r1', hatchetRunId: 'h1' },
    });
    renderApp(<NewApplicationPage />, { path: '/businesses/:id/applications/new', route: '/businesses/b1/applications/new' });
    expect(await screen.findByText('Still needed from the business profile')).toBeInTheDocument();
    expect(screen.queryByLabelText('What is the credit score?')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('How much do you want to finance?'), { target: { value: '90000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check lenders' }));
    expect(await screen.findByText('1 answer needs attention')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('How many recent contracts?'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Check lenders' }));
    expect(await screen.findByText('other page')).toBeInTheDocument();
    const patch = calls.find((c) => c.init?.method === 'PATCH');
    expect(JSON.parse(String(patch!.init!.body))).toEqual({ answers: { 'credit.recent_contract_count': 2 } });
  });
});
