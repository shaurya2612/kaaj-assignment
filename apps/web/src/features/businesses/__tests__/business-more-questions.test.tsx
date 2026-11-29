import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { field } from '../../../../test/catalog';
import { renderApp, stubApi } from '../../../../test/render';
import { BusinessMoreQuestions } from '../business-more-questions';

describe('BusinessMoreQuestions', () => {
  it('offers extra profile questions by how many lenders check them, and saves them to the business', async () => {
    const calls = stubApi({
      'GET /form-fields?scope=profile&tier=extended&ranked=true': [
        { ...field('guarantor.years_licensed', 'Years licensed', 'number', { tier: 'extended', scope: 'profile', question: 'How many years licensed?' }), impactScore: 1, lendersChecked: 1, hardRules: 1 },
        { ...field('guarantor.owns_home', 'Owns a home', 'boolean', { tier: 'extended', scope: 'profile', question: 'Does the guarantor own their home?' }), impactScore: 2, lendersChecked: 2, hardRules: 2 },
      ],
      'PATCH /businesses/b1': { id: 'b1' },
    });
    renderApp(<BusinessMoreQuestions businessId="b1" answers={{}} hasOpenRequests />);

    const notes = await screen.findAllByText(/Checked by \d lenders?/);
    expect(notes.map((n) => n.textContent)).toEqual(['Checked by 2 lenders', 'Checked by 1 lender']);
    await userEvent.click(screen.getByRole('radio', { name: 'Owns a home: Yes' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save answers' }));
    await waitFor(() => {
      const patch = calls.find((c) => c.init?.method === 'PATCH');
      expect(JSON.parse(String(patch!.init!.body))).toEqual({ answers: { 'guarantor.owns_home': true } });
    });
  });
});
