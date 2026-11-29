import { describe, expect, it } from 'vitest';
import type { ExtractionClient } from '../../extraction/run-extraction';
import { reviewNewField, verdictFrom, type FieldReviewInput, type ModelJudgement } from '../review-new-field';

const input = (field: Partial<FieldReviewInput['field']> = {}): FieldReviewInput => ({
  sentence: 'Equipment older than 12 years is not eligible.',
  reason: 'no field',
  field: { key: 'loan.likes_hamburgers', label: 'Likes hamburgers', question: 'Do you like hamburgers?', inputType: 'boolean', ...field },
  candidates: [{ key: 'equipment.age_years', label: 'Equipment age', question: 'How old is the equipment?' }],
});
const judged = (j: Partial<ModelJudgement> = {}): ModelJudgement => ({
  relevant: true,
  relevanceReason: 'Fits.',
  duplicateKey: null,
  duplicateReason: '',
  fairLendingConcern: null,
  suggestedLabel: 'Equipment age',
  suggestedQuestion: 'How old is the equipment?',
  ...j,
});

describe('verdictFrom', () => {
  it('refuses a question unrelated to the sentence, with suggested wording', () => {
    expect(verdictFrom(input(), judged({ relevant: false, relevanceReason: 'Food preferences say nothing about equipment age.' }))).toEqual({
      verdict: 'irrelevant',
      reason: 'Food preferences say nothing about equipment age.',
      duplicateOf: null,
      suggestion: { label: 'Equipment age', question: 'How old is the equipment?' },
    });
  });

  it('points to an existing question that asks the same thing, ignoring keys it wasn’t shown', () => {
    expect(verdictFrom(input(), judged({ duplicateKey: 'equipment.age_years', duplicateReason: 'Same.' }))).toMatchObject({
      verdict: 'duplicate',
      duplicateOf: { key: 'equipment.age_years' },
    });
    expect(verdictFrom(input(), judged({ duplicateKey: 'loan.made_up' })).verdict).toBe('ok');
  });

  it('puts fair lending first: the fixed list, then the model', () => {
    expect(verdictFrom(input({ label: 'Married', question: 'Is the guarantor married?' }), judged()).verdict).toBe('fair_lending');
    expect(verdictFrom(input(), judged({ relevant: false, fairLendingConcern: 'Stands in for age.' }))).toMatchObject({ verdict: 'fair_lending', reason: 'Stands in for age.' });
  });
});

describe('reviewNewField', () => {
  it('asks the model once with the sentence, proposal and existing questions', async () => {
    const requests: Record<string, unknown>[] = [];
    const client = { responses: { create: async (req: Record<string, unknown>) => (requests.push(req), { output_text: JSON.stringify(judged({ relevant: false })) }) } } as unknown as ExtractionClient;
    expect((await reviewNewField(client, 'm', input())).verdict).toBe('irrelevant');
    expect(JSON.parse(requests[0]!.input as string)).toMatchObject({ sentence: input().sentence, proposed: { label: 'Likes hamburgers' }, existing: [{ key: 'equipment.age_years' }] });
  });

  it('skips the model when the fixed list already refuses the question', async () => {
    const client = { responses: { create: async () => { throw new Error('should not be called'); } } } as unknown as ExtractionClient;
    expect((await reviewNewField(client, 'm', input({ label: 'Religion', question: 'What is your religion?' }))).verdict).toBe('fair_lending');
  });
});
