import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { field } from '../../../../test/catalog';
import { renderApp, stubApi } from '../../../../test/render';
import { EditBusinessPage } from '../edit-business-page';

const fields = [
  field('credit.recent_contract_count', 'Recent equipment contracts', 'number', { scope: 'profile', question: 'How many recent equipment contracts?' }),
  field('guarantor.fico', 'Guarantor credit score', 'number', { scope: 'profile', question: 'What is the credit score?', validation: { min: 300, max: 850, integer: true } }),
];

function stub() {
  return stubApi({
    'GET /businesses/b1': { id: 'b1', name: 'Rivera Excavation', answers: { 'guarantor.fico': 715 }, applications: [] },
    'GET /form-fields?scope=profile': fields,
    'GET /taxonomy': { industries: [], equipmentTypes: [] },
    'PATCH /businesses/b1': { id: 'b1' },
    'POST /applications/a1/submit': { runId: 'r2', hatchetRunId: 'h2' },
  });
}

describe('EditBusinessPage', () => {
  it('opens with saved answers, highlights the missing ones, then saves, checks lenders and goes back', async () => {
    const calls = stub();
    renderApp(<EditBusinessPage />, {
      path: '/businesses/:id/edit',
      route: '/businesses/b1/edit?missing=credit.recent_contract_count&from=%2Fbusinesses%2Fb1%2Fapplications%2Fa1&check=a1',
    });
    expect(await screen.findByText('Lenders need this answer before they can be checked.')).toBeInTheDocument();
    expect(screen.getByLabelText('What is the credit score?')).toHaveValue(715);

    await userEvent.type(screen.getByLabelText('How many recent equipment contracts?'), '2');
    await userEvent.click(screen.getByRole('button', { name: 'Save and check lenders' }));
    await waitFor(() => expect(screen.getByText('other page')).toBeInTheDocument());
    const patch = calls.find((c) => c.init?.method === 'PATCH');
    expect(JSON.parse(String(patch!.init!.body))).toEqual({ name: 'Rivera Excavation', answers: { 'credit.recent_contract_count': 2 } });
    expect(calls.some((c) => c.url.endsWith('/applications/a1/submit'))).toBe(true);
  });

  it('refuses to save an impossible credit score', async () => {
    const calls = stub();
    renderApp(<EditBusinessPage />, { path: '/businesses/:id/edit', route: '/businesses/b1/edit' });
    const fico = await screen.findByLabelText('What is the credit score?');
    await userEvent.clear(fico);
    await userEvent.type(fico, '900');
    await userEvent.type(screen.getByLabelText('How many recent equipment contracts?'), '1');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Enter a number from 300 to 850.')).toBeInTheDocument();
    expect(calls.some((c) => c.init?.method === 'PATCH')).toBe(false);
  });
});
