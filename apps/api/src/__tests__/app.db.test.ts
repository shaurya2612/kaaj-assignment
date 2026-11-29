import { readLenderSeeds, seedLenders } from '@lender-match/db';
import { DEMO_BUSINESSES } from '@lender-match/workflows/demo';
import { describe, expect, it } from 'vitest';
import { useApi } from '../../test/helpers';

type Result = { lenderSlug: string; status: string; eligible: boolean; fitScore: number; bestConfirmed: { key: string } | null; criteria: unknown[] };

const STATUS_ORDER = ['eligible', 'needs_info', 'ineligible', 'error'];

/** End to end over HTTP: business → loan request → check lenders → results → follow-up answer → withdraw. */
describe('buildApp', () => {
  const api = useApi({ underwrite: 'inline' });
  const cedar = DEMO_BUSINESSES.find((d) => d.name === 'Cedar Landscaping')!;

  it('takes a business from its first answers to a decision at every published lender', async () => {
    await seedLenders(api.db, readLenderSeeds());

    const business = await api.app.inject({ method: 'POST', url: '/businesses', payload: { name: cedar.name, answers: cedar.profile } });
    expect(business.statusCode).toBe(201);
    const request = await api.app.inject({ method: 'POST', url: `/businesses/${business.json().id}/applications`, payload: { answers: cedar.deal } });
    expect(request.statusCode).toBe(201);
    const appId = request.json().id as string;

    // Check lenders: 202 with a run id; the stubbed engine has already run every step.
    const submit = await api.app.inject({ method: 'POST', url: `/applications/${appId}/submit` });
    expect(submit.statusCode).toBe(202);
    const run = (await api.app.inject({ url: `/runs/${submit.json().runId}` })).json();
    expect(run).toMatchObject({ status: 'completed', totalLenders: 5, completedLenders: 5 });

    // One ranked result per lender, each with its yes/no, program, fit score and reasons.
    const first = (await api.app.inject({ url: `/applications/${appId}/results` })).json();
    const results = first.results as Result[];
    expect(results).toHaveLength(5);
    const order = results.map((r) => STATUS_ORDER.indexOf(r.status));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    for (const r of results) {
      expect(r.eligible).toBe(r.status === 'eligible');
      expect(r.criteria.length).toBeGreaterThan(0);
      if (r.eligible) expect(r.bestConfirmed).not.toBeNull();
    }
    const apex = results.find((r) => r.lenderSlug === 'apex-commercial-capital')!;
    expect(apex.status).toBe('needs_info');
    expect(first.nextQuestions[0].field).toBe('credit.paynet');

    // Answering PayNet re-checks only the lenders that read it, and decides Apex.
    const answer = await api.app.inject({ method: 'POST', url: `/applications/${appId}/answers`, payload: { answers: { 'credit.paynet': 700 } } });
    expect(answer.statusCode).toBe(202);
    const scoped = api.underwriteStarted.at(-1)!;
    expect(scoped.lenderIds).toEqual(answer.json().affectedLenderIds);
    expect(scoped.lenderIds!.length).toBeLessThan(5);

    const after = (await api.app.inject({ url: `/applications/${appId}/results` })).json();
    expect(after.results).toHaveLength(5);
    expect(after.results.find((r: Result) => r.lenderSlug === 'apex-commercial-capital')).toMatchObject({ status: 'eligible', eligible: true });
    expect(after.results.some((r: Result) => r.status === 'needs_info')).toBe(false);

    // Withdrawing stops further checks.
    const withdrawn = await api.app.inject({ method: 'POST', url: `/applications/${appId}/withdraw` });
    expect(withdrawn.json().status).toBe('withdrawn');
    const resubmit = await api.app.inject({ method: 'POST', url: `/applications/${appId}/submit` });
    expect(resubmit.statusCode).toBe(409);
  });
});
