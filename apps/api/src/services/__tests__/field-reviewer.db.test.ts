import { EMBEDDING_DIMENSIONS } from '@lender-match/core';
import type { OpenAIClient } from '@lender-match/ingestion';
import { describe, expect, it } from 'vitest';
import { useApi } from '../../../test/helpers';
import { createFieldReviewer } from '../field-reviewer';

/** Embeddings of the right size, and a model that calls the proposal a repeat of loan.amount. */
function fakeClient() {
  const asked: { input: string }[] = [];
  const client = {
    embeddings: { create: async ({ input }: { input: string[] }) => ({ data: input.map((_t, index) => ({ index, embedding: Array(EMBEDDING_DIMENSIONS).fill(0.01) })) }) },
    responses: {
      create: async (req: { input: string }) => (
        asked.push(req),
        {
          output_text: JSON.stringify({
            relevant: true,
            relevanceReason: 'Fits.',
            duplicateKey: 'loan.amount',
            duplicateReason: 'Same as the loan amount.',
            fairLendingConcern: null,
            suggestedLabel: 'Loan amount',
            suggestedQuestion: 'How much?',
          }),
        }
      ),
    },
  } as unknown as OpenAIClient;
  return { client, asked };
}

describe('createFieldReviewer', () => {
  const api = useApi();

  it('shows the model the closest existing questions and returns its verdict', async () => {
    const { client, asked } = fakeClient();
    const reviewer = createFieldReviewer(api.db, client, 'm');
    const review = await reviewer.review({ sentence: 'Loans up to $250,000.', reason: null, field: { key: 'loan.size', label: 'Loan amount', question: 'How big is the loan?', inputType: 'currency' } });
    expect(JSON.parse(asked[0]!.input).existing).toContainEqual(expect.objectContaining({ key: 'loan.amount' }));
    expect(review).toMatchObject({ verdict: 'duplicate', duplicateOf: { key: 'loan.amount' } });
    await expect(reviewer.saved()).resolves.toBeUndefined();
  });
});
