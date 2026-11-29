import { readLenderSeeds, seedLenders } from '@lender-match/db';
import { DEMO_BUSINESSES } from '@lender-match/workflows/demo';
import { describe, expect, it } from 'vitest';
import { useApi } from '../../../test/helpers';

const cedar = DEMO_BUSINESSES.find((d) => d.name === 'Cedar Landscaping')!;

describe('businessQuestionRoutes', () => {
  const api = useApi({ underwrite: 'inline' });

  it('offers the next useful question, and answering it re-checks the request so it drops out', async () => {
    await seedLenders(api.db, readLenderSeeds());
    const biz = (await api.app.inject({ method: 'POST', url: '/businesses', payload: { name: cedar.name, answers: cedar.profile } })).json();
    const app = (await api.app.inject({ method: 'POST', url: `/businesses/${biz.id}/applications`, payload: { answers: cedar.deal } })).json();
    await api.app.inject({ method: 'POST', url: `/applications/${app.id}/submit` });

    const before = (await api.app.inject({ url: `/businesses/${biz.id}/questions` })).json();
    expect(before.questions[0].field).toBe('credit.paynet');

    const saved = await api.app.inject({ method: 'POST', url: `/businesses/${biz.id}/answers`, payload: { answers: { 'credit.paynet': 700 } } });
    expect(saved.statusCode).toBe(200);
    expect(saved.json().rechecked).toHaveLength(1);

    const after = (await api.app.inject({ url: `/businesses/${biz.id}/questions` })).json();
    expect(after.questions.map((q: { field: string }) => q.field)).not.toContain('credit.paynet');
    expect((await api.app.inject({ url: `/businesses/${biz.id}/questions/x` })).statusCode).toBe(404);
  });

  it('says 422 for an answer outside the business profile', async () => {
    const biz = (await api.app.inject({ method: 'POST', url: '/businesses', payload: { name: 'X', answers: {} } })).json();
    const res = await api.app.inject({ method: 'POST', url: `/businesses/${biz.id}/answers`, payload: { answers: { 'guarantor.fico': 900 } } });
    expect(res.statusCode).toBe(422);
  });
});
