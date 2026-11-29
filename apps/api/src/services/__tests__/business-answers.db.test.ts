import { createBusinessRepo, readLenderSeeds, seedLenders } from '@lender-match/db';
import { DEMO_BUSINESSES } from '@lender-match/workflows/demo';
import { describe, expect, it } from 'vitest';
import { useApi } from '../../../test/helpers';
import { saveBusinessAnswers } from '../business-answers';

const cedar = DEMO_BUSINESSES.find((d) => d.name === 'Cedar Landscaping')!;

describe('saveBusinessAnswers', () => {
  const api = useApi();

  it('saves the profile answer and re-checks only affected lenders on each open request, skipping one still checking', async () => {
    await seedLenders(api.db, readLenderSeeds());
    const biz = (await api.app.inject({ method: 'POST', url: '/businesses', payload: { name: cedar.name, answers: cedar.profile } })).json();
    const make = async () => (await api.app.inject({ method: 'POST', url: `/businesses/${biz.id}/applications`, payload: { answers: cedar.deal } })).json().id as string;
    const [first, second, draft] = [await make(), await make(), await make()];
    await api.app.inject({ method: 'POST', url: `/applications/${first}/submit` });
    await api.app.inject({ method: 'POST', url: `/applications/${second}/submit` });
    // The recorded trigger never finishes a run, so both checks are still open: finish the first by hand.
    const { createRunRepo } = await import('@lender-match/db');
    const runs = createRunRepo(api.db);
    await runs.setStatus((await runs.openRun(first))!.id, 'completed');

    const saved = await saveBusinessAnswers(api.db, async () => 'hatchet-x', biz.id, { 'credit.paynet': 700 });
    expect(saved.savedKeys).toEqual(['credit.paynet']);
    expect(saved.affectedLenderIds.length).toBeGreaterThanOrEqual(2);
    expect(saved.rechecked.map((r) => r.applicationId)).toEqual([first]);
    expect(saved.skipped).toEqual([second]);
    expect(saved.rechecked.map((r) => r.applicationId)).not.toContain(draft);
    expect((await createBusinessRepo(api.db).get(biz.id)).answers['credit.paynet']).toBe(700);
  });

  it('refuses a deal answer, which belongs to a loan request', async () => {
    const biz = (await api.app.inject({ method: 'POST', url: '/businesses', payload: { name: 'X', answers: {} } })).json();
    await expect(saveBusinessAnswers(api.db, async () => 'h', biz.id, { 'loan.amount': 5 })).rejects.toThrow();
  });
});
