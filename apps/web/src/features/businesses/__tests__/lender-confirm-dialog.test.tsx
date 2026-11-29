import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { LenderResult } from '@/lib/business-api-types';
import { field } from '../../../../test/catalog';
import { renderApp, stubApi } from '../../../../test/render';
import { confirmLabel, LenderConfirmDialog } from '../lender-confirm-dialog';

const pending = { key: 'standard_a', name: 'Standard A', rank: 2, rateNote: null, missingFields: ['credit.paynet'] };
const result = { lenderId: 'l1', lenderName: 'Apex Commercial Capital', status: 'needs_info', pendingBetter: pending, missingFields: ['credit.paynet'] } as unknown as LenderResult;

describe('confirmLabel', () => {
  it('counts the answers needed to decide a lender, or to reach its better program', () => {
    expect(confirmLabel(result)).toBe('Answer 1 question to confirm');
    expect(confirmLabel({ status: 'eligible', pendingBetter: { ...pending, missingFields: ['a', 'b'] }, missingFields: [] })).toBe('Answer 2 questions for Standard A');
  });
});

describe('LenderConfirmDialog', () => {
  it("loads the lender's questions, saves the answers, and closes", async () => {
    const calls = stubApi({
      'GET /applications/a1/lenders/l1/questions': {
        lenderId: 'l1',
        lenderName: 'Apex Commercial Capital',
        questions: [{ field: 'credit.paynet', unlocksProgram: 'Standard A', unlocksRank: 2, hard: true, definition: field('credit.paynet', 'PayNet score', 'number', { question: 'What is the PayNet score?' }) }],
      },
      'POST /applications/a1/answers': { savedKeys: ['credit.paynet'], affectedLenderIds: ['l1', 'l2'], runId: 'r9' },
    });
    renderApp(<LenderConfirmDialog applicationId="a1" result={result} saved={{}} />);

    await userEvent.click(screen.getByRole('button', { name: 'Answer 1 question to confirm' }));
    expect(await screen.findByText('Apex Commercial Capital: a few more answers')).toBeInTheDocument();
    expect(await screen.findByText('Needed for Standard A')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('What is the PayNet score?'), '690');
    await userEvent.click(screen.getByRole('button', { name: 'Save and check again' }));

    await waitFor(() => expect(screen.queryByText('Apex Commercial Capital: a few more answers')).not.toBeInTheDocument());
    const post = calls.find((c) => c.init?.method === 'POST');
    expect(JSON.parse(String(post!.init!.body))).toEqual({ answers: { 'credit.paynet': 690 } });
  });
});
