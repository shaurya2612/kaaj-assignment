import { EMBEDDING_DIMENSIONS } from '@lender-match/core';
import type { OpenAIClient } from '@lender-match/ingestion';
import { describe, expect, it } from 'vitest';
import { useApi } from '../../../test/helpers';
import { ModelUnavailableError } from '../../errors';
import { createFieldReviewer, lazyFieldReviewer } from '../field-reviewer';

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

describe('lazyFieldReviewer', () => {
  const field = { key: 'x.y', label: 'Y', question: 'Y?', inputType: 'boolean' as const, scope: 'profile' as const };

  it('creates the real reviewer only when first used (D-072)', async () => {
    let made = 0;
    const real = { review: async () => ({ verdict: 'ok' as const, reason: 'fine', duplicateOf: null, suggestion: null }), saved: async () => {} };
    const lazy = lazyFieldReviewer(true, () => (made++, real));
    expect(made).toBe(0);
    expect((await lazy.review({ sentence: 's', reason: null, field })).verdict).toBe('ok');
    await lazy.saved();
    expect(made).toBe(1);
  });

  it('answers with a clear error without an OpenAI key, and never builds the client', async () => {
    const lazy = lazyFieldReviewer(false, () => {
      throw new Error('should not be called');
    });
    await expect(lazy.review({ sentence: 's', reason: null, field })).rejects.toBeInstanceOf(ModelUnavailableError);
    await expect(lazy.saved()).resolves.toBeUndefined();
  });
});
