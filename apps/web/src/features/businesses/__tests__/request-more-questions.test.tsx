import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { field } from '../../../../test/catalog';
import { renderApp, stubApi } from '../../../../test/render';
import { RequestMoreQuestions } from '../request-more-questions';

const paynet = field('credit.paynet', 'PayNet score', 'number', { question: 'What is the PayNet score?' });
const next = [{ field: 'credit.paynet', score: 2, lendersAffected: 2, lenderIds: ['l1', 'l2'], reason: "Could change 2 lenders' answers", definition: paynet }];

describe('RequestMoreQuestions', () => {
  it('ranks by what each answer could change for this request, and saves through the follow-up route', async () => {
    const calls = stubApi({
      'GET /form-fields?tier=extended&ranked=true': [],
      'POST /applications/a1/answers': { savedKeys: ['credit.paynet'], affectedLenderIds: ['l1', 'l2'], runId: 'r9' },
    });
    renderApp(<RequestMoreQuestions applicationId="a1" answers={{}} nextQuestions={next} checking={false} />);
    expect(screen.getByText("Could change 2 lenders' answers")).toBeInTheDocument();
    expect(screen.getByText(/could change a lender’s decision on this request/)).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('What is the PayNet score?'), '700');
    await userEvent.click(screen.getByRole('button', { name: 'Save and check again' }));
    await waitFor(() => expect(calls.some((c) => c.init?.method === 'POST' && c.url.endsWith('/applications/a1/answers'))).toBe(true));
  });

  it('holds saving while a check runs', () => {
    stubApi({ 'GET /form-fields?tier=extended&ranked=true': [] });
    renderApp(<RequestMoreQuestions applicationId="a1" answers={{}} nextQuestions={next} checking />);
    expect(screen.getByText('Wait for the current check to finish.')).toBeInTheDocument();
  });
});
