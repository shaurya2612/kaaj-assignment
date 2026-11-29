import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { field } from '../../../../test/catalog';
import { renderApp, stubApi } from '../../../../test/render';
import { EditApplicationPage } from '../edit-application-page';

const fields = [
  field('loan.amount', 'Loan amount', 'currency', { question: 'How much is the loan?', validation: { min: 1 } }),
  field('loan.is_sale_leaseback', 'Sale-leaseback or cash-out', 'boolean', { question: 'Is this a sale-leaseback?' }),
];
const app = (status: string) => ({ id: 'a1', businessId: 'b1', businessName: 'Rivera Excavation', status, profileAnswers: {}, dealAnswers: { 'loan.amount': 90000 }, answers: {} });

describe('EditApplicationPage', () => {
  it('highlights the missing answer, then saves only changes and checks lenders again', async () => {
    const calls = stubApi({
      'GET /applications/a1': app('submitted'),
      'GET /form-fields?scope=deal': fields,
      'GET /taxonomy': { industries: [], equipmentTypes: [] },
      'PATCH /applications/a1': app('submitted'),
      'POST /applications/a1/submit': { runId: 'r2', hatchetRunId: 'h2' },
    });
    renderApp(<EditApplicationPage />, { path: '/businesses/:id/applications/:appId/edit', route: '/businesses/b1/applications/a1/edit?missing=loan.is_sale_leaseback' });
    expect(await screen.findByText('Lenders need this answer before they can be checked.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: 'Sale-leaseback or cash-out: No' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save and check lenders' }));
    await waitFor(() => expect(calls.some((c) => c.url.endsWith('/applications/a1/submit'))).toBe(true));
    const patch = calls.find((c) => c.init?.method === 'PATCH');
    expect(JSON.parse(String(patch!.init!.body))).toEqual({ answers: { 'loan.is_sale_leaseback': false } });
  });

  it('explains that a withdrawn request can’t be changed', async () => {
    stubApi({ 'GET /applications/a1': app('withdrawn'), 'GET /form-fields?scope=deal': fields, 'GET /taxonomy': { industries: [], equipmentTypes: [] } });
    renderApp(<EditApplicationPage />, { path: '/businesses/:id/applications/:appId/edit', route: '/businesses/b1/applications/a1/edit' });
    expect(await screen.findByText(/was withdrawn, so it can’t be changed/)).toBeInTheDocument();
  });
});
