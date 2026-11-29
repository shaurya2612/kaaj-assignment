import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { field } from '../../../../test/catalog';
import { renderApp, stubApi } from '../../../../test/render';
import { BusinessMoreQuestions, savedBusinessMessage } from '../business-more-questions';

const yearsLicensed = field('guarantor.years_licensed', 'Years licensed', 'number', { tier: 'extended', scope: 'profile', question: 'How many years licensed?' });
const ownsHome = field('guarantor.owns_home', 'Owns a home', 'boolean', { tier: 'extended', scope: 'profile', question: 'Does the guarantor own their home?' });
const paynet = field('credit.paynet', 'PayNet MasterScore', 'number', { scope: 'profile', question: 'What is the PayNet score?' });
const RANKED = {
  'GET /form-fields?scope=profile&tier=extended&ranked=true': [
    { ...yearsLicensed, impactScore: 1, lendersChecked: 1, hardRules: 1 },
    { ...ownsHome, impactScore: 2, lendersChecked: 2, hardRules: 2 },
  ],
};
const saved = { savedKeys: ['guarantor.owns_home'], affectedLenderIds: ['l1', 'l2'], rechecked: [{ applicationId: 'a1', runId: 'r1' }], skipped: [] };

describe('BusinessMoreQuestions', () => {
  it('before any check, offers extra questions by how many lenders check them, and saves them', async () => {
    const calls = stubApi({ ...RANKED, 'GET /businesses/b1/questions': { businessId: 'b1', checkedRequests: 0, checking: false, questions: [] }, 'POST /businesses/b1/answers': saved });
    renderApp(<BusinessMoreQuestions businessId="b1" answers={{}} />);

    const notes = await screen.findAllByText(/Checked by \d lenders?/);
    expect(notes.map((n) => n.textContent)).toEqual(['Checked by 2 lenders', 'Checked by 1 lender']);
    await userEvent.click(screen.getByRole('radio', { name: 'Owns a home: Yes' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save answers' }));
    await waitFor(() => {
      const post = calls.find((c) => c.init?.method === 'POST');
      expect(JSON.parse(String(post!.init!.body))).toEqual({ answers: { 'guarantor.owns_home': true } });
    });
  });

  it('after a check, offers only the questions that could change a lender’s answer', async () => {
    stubApi({
      ...RANKED,
      'GET /businesses/b1/questions': {
        businessId: 'b1',
        checkedRequests: 1,
        checking: false,
        questions: [{ field: 'credit.paynet', score: 2, lendersAffected: 2, requests: 1, reason: 'Could change 2 lenders’ answers', definition: paynet }],
      },
    });
    renderApp(<BusinessMoreQuestions businessId="b1" answers={{}} />);
    expect(await screen.findByText('Could change 2 lenders’ answers')).toBeInTheDocument();
    expect(screen.queryByText('How many years licensed?')).not.toBeInTheDocument();
  });

  it('says more questions may follow while a re-check runs, and offers nothing when nothing would help', async () => {
    stubApi({ ...RANKED, 'GET /businesses/b1/questions': { businessId: 'b1', checkedRequests: 1, checking: true, questions: [] } });
    renderApp(<BusinessMoreQuestions businessId="b1" answers={{}} />);
    expect(await screen.findByText(/more useful questions may appear/)).toBeInTheDocument();
  });
});

describe('savedBusinessMessage', () => {
  it('says which checks started and which requests are still being checked', () => {
    expect(savedBusinessMessage(saved)).toBe('Answers saved. Checking 2 lenders again on 1 loan request…');
    expect(savedBusinessMessage({ ...saved, rechecked: [], skipped: ['a2'] })).toBe('Answers saved. 1 request is still being checked and will show that answers changed.');
    expect(savedBusinessMessage({ ...saved, rechecked: [], affectedLenderIds: [] })).toBe('Answers saved. They’ll be used on every loan request for this business.');
  });
});
