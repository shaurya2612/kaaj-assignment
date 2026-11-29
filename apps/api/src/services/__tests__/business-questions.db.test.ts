import { readLenderSeeds, seedLenders } from '@lender-match/db';
import { DEMO_BUSINESSES } from '@lender-match/workflows/demo';
import { describe, expect, it } from 'vitest';
import { useApi } from '../../../test/helpers';
import { businessQuestions, combineQuestions } from '../business-questions';

const cedar = DEMO_BUSINESSES.find((d) => d.name === 'Cedar Landscaping')!;
const def = (scope: 'profile' | 'deal') => ({ scope }) as never;

describe('combineQuestions', () => {
  it('adds a profile question up across loan requests and leaves deal questions to each request', () => {
    const q = (field: string, score: number, scope: 'profile' | 'deal' = 'profile') => ({ field, score, lendersAffected: score, lenderIds: [], reason: '', hardRules: 1, definition: def(scope), tier: 'extended', scope }) as never;
    const combined = combineQuestions([[q('credit.paynet', 2), q('equipment.mileage', 5, 'deal')], [q('credit.paynet', 1), q('guarantor.owns_home', 1)]]);
    expect(combined.map((c) => [c.field, c.score, c.reason])).toEqual([
      ['credit.paynet', 3, 'Could change 3 lenders’ answers across 2 loan requests'],
      ['guarantor.owns_home', 1, 'Could change 1 lender’s answer'],
    ]);
  });
});

describe('businessQuestions', () => {
  const api = useApi({ underwrite: 'inline' });

  it('offers only questions that could change an answer on a checked loan request', async () => {
    await seedLenders(api.db, readLenderSeeds());
    const biz = (await api.app.inject({ method: 'POST', url: '/businesses', payload: { name: cedar.name, answers: cedar.profile } })).json();
    expect(await businessQuestions(api.db, biz.id)).toMatchObject({ checkedRequests: 0, checking: false, questions: [] });

    const app = (await api.app.inject({ method: 'POST', url: `/businesses/${biz.id}/applications`, payload: { answers: cedar.deal } })).json();
    await api.app.inject({ method: 'POST', url: `/applications/${app.id}/submit` });
    const after = await businessQuestions(api.db, biz.id);
    expect(after.checkedRequests).toBe(1);
    expect(after.questions[0]).toMatchObject({ field: 'credit.paynet', lendersAffected: 2, requests: 1 });
    // Trucking and medical questions can't change anything for a landscaping business.
    expect(after.questions.map((q) => q.field)).not.toContain('business.trucks_operated');
  });
});
