import { createBusinessRepo, readLenderSeeds, seedLenders } from '@lender-match/db';
import { createUnderwriteDeps, deriveFeaturesStep, evaluateBatchStep, rankAndPersistStep } from '@lender-match/workflows';
import { describe, expect, it } from 'vitest';
import { useApi } from '../../../test/helpers';

describe('underwritingRoutes', () => {
  const api = useApi();

  it('submits an application (202), reports run status, returns ranked results/questions, and scopes follow-up answers', async () => {
    await seedLenders(api.db, readLenderSeeds());

    const biz = (
      await api.app.inject({
        method: 'POST',
        url: '/businesses',
        payload: {
          name: 'Rivera Excavation',
          answers: {
            'business.industry': 'construction',
            'business.state': 'TX',
            'business.start_date': '2020-01-01',
            'business.annual_revenue': 1200000,
            'guarantor.fico': 715,
            'guarantor.has_bankruptcy': false,
            'guarantor.has_judgments': false,
            'guarantor.has_foreclosures': false,
            'guarantor.has_repossessions': false,
            'guarantor.has_tax_liens': false,
            'guarantor.has_collections_last_3y': false,
            'guarantor.is_us_citizen': true,
            'credit.largest_comparable_credit': 120000,
            'credit.recent_contract_count': 2,
          },
        },
      })
    ).json();

    const appRec = (
      await api.app.inject({
        method: 'POST',
        url: `/businesses/${biz.id}/applications`,
        payload: {
          answers: {
            'deal.has_guarantor': true,
            'loan.amount': 120000,
            'loan.term_months': 48,
            'loan.is_sale_leaseback': false,
            'equipment.type': 'construction_equipment_heavy',
            'equipment.year': 2021,
            'equipment.is_private_party': false,
          },
        },
      })
    ).json();

    const sub = await api.app.inject({ method: 'POST', url: `/applications/${appRec.id}/submit` });
    expect(sub.statusCode).toBe(202);
    const { runId } = sub.json();
    expect(api.underwriteStarted).toHaveLength(1);

    const runRes = await api.app.inject({ url: `/runs/${runId}` });
    expect(runRes.statusCode).toBe(200);
    expect(runRes.json().status).toBe('queued');

    // Run workflow steps directly (no Hatchet engine needed in tests)
    const uwDeps = createUnderwriteDeps(api.db);
    const derived = await deriveFeaturesStep(uwDeps, { runId, applicationId: appRec.id });
    for (const t of derived.targets) {
      await evaluateBatchStep(uwDeps, { runId, applicationId: appRec.id, lenderIds: [t.lenderId] }, 0);
    }
    await rankAndPersistStep(uwDeps, { runId, applicationId: appRec.id }, []);

    const results = (await api.app.inject({ url: `/applications/${appRec.id}/results` })).json();
    expect(results.results).toHaveLength(5);
    expect(results.nextQuestions[0].field).toBe('credit.paynet');

    const apex = results.results.find((r: { lenderSlug: string }) => r.lenderSlug === 'apex-commercial-capital');
    const lenderQs = (await api.app.inject({ url: `/applications/${appRec.id}/lenders/${apex.lenderId}/questions` })).json();
    expect(lenderQs.questions.map((q: { field: string }) => q.field)).toContain('credit.paynet');

    // Answering PayNet saves on the business profile and triggers a scoped follow-up re-check
    const followUp = await api.app.inject({
      method: 'POST',
      url: `/applications/${appRec.id}/answers`,
      payload: { answers: { 'credit.paynet': 680 } },
    });
    expect(followUp.statusCode).toBe(202);
    expect(followUp.json().savedKeys).toEqual(['credit.paynet']);
    expect(followUp.json().affectedLenderIds.length).toBeGreaterThanOrEqual(3);
    expect(api.underwriteStarted).toHaveLength(2);
    expect(api.underwriteStarted[1]!.lenderIds).toEqual(followUp.json().affectedLenderIds);

    // Ranked form-fields endpoint works for pre-run business questions
    const ranked = await api.app.inject({ url: '/form-fields?scope=profile&tier=extended&ranked=true' });
    expect(ranked.statusCode).toBe(200);
    expect(ranked.json()[0]).toHaveProperty('lendersChecked');
  });

  it('refuses forced failures unless the demo setting is on, and refuses follow-up answers while a check runs', async () => {
    await seedLenders(api.db, readLenderSeeds());
    const biz = (await api.app.inject({ method: 'POST', url: '/businesses', payload: { name: 'Cedar Haulers', answers: { 'guarantor.fico': 690 } } })).json();
    const appRec = (await api.app.inject({ method: 'POST', url: `/businesses/${biz.id}/applications`, payload: { answers: { 'loan.amount': 90000 } } })).json();

    const forced = await api.app.inject({ method: 'POST', url: `/applications/${appRec.id}/submit`, payload: { alwaysFailLender: 'falcon-equipment-finance' } });
    expect(forced.statusCode).toBe(422);
    expect(forced.json().error.fields[0]).toMatchObject({ path: 'body.alwaysFailLender', message: expect.stringContaining('ENABLE_FAULT_INJECTION=1') });
    expect(api.underwriteStarted).toHaveLength(0);

    const sub = await api.app.inject({ method: 'POST', url: `/applications/${appRec.id}/submit` });
    expect(sub.statusCode).toBe(202);

    // The run hasn't finished: a follow-up answer is refused and nothing is saved (D-086).
    const followUp = await api.app.inject({ method: 'POST', url: `/applications/${appRec.id}/answers`, payload: { answers: { 'credit.paynet': 680 } } });
    expect(followUp.statusCode).toBe(409);
    expect(followUp.json().error.code).toBe('run_in_progress');
    expect((await createBusinessRepo(api.db).get(biz.id)).answers['credit.paynet']).toBeUndefined();
    expect(api.underwriteStarted).toHaveLength(1);

    const results = (await api.app.inject({ url: `/applications/${appRec.id}/results` })).json();
    expect(results.checking).toMatchObject({ runId: sub.json().runId, status: 'queued' });
    expect(results.results).toEqual([]);
  });
});
