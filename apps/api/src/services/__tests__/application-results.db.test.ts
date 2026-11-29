import { createApplicationRepo, createBusinessRepo, loadStartingData, readLenderSeeds, seedLenders, seedStartingData } from '@lender-match/db';
import { createUnderwriteDeps, deriveFeaturesStep, evaluateBatchStep, rankAndPersistStep, startUnderwriting } from '@lender-match/workflows';
import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../../packages/db/test/helpers';
import { buildApplicationResults } from '../application-results';

describe('buildApplicationResults', () => {
  const db = useTestDb();

  it('builds ranked results with nextQuestions and identifies lenders affected by a field', async () => {
    await seedStartingData(db, loadStartingData());
    await seedLenders(db, readLenderSeeds());

    const biz = await createBusinessRepo(db).create({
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
    });
    const app = await createApplicationRepo(db).create(biz.id, {
      set: {
        'deal.has_guarantor': true,
        'loan.amount': 120000,
        'loan.term_months': 48,
        'loan.is_sale_leaseback': false,
        'equipment.type': 'construction_equipment_heavy',
        'equipment.year': 2021,
        'equipment.is_private_party': false,
      },
    });

    const uwDeps = createUnderwriteDeps(db);
    const { runId } = await startUnderwriting(
      { runs: uwDeps.runs as never, markSubmitted: async () => {}, trigger: async () => 'h-1' },
      { applicationId: app.id },
    );
    const derived = await deriveFeaturesStep(uwDeps, { runId, applicationId: app.id });
    for (const t of derived.targets) {
      await evaluateBatchStep(uwDeps, { runId, applicationId: app.id, lenderIds: [t.lenderId] }, 0);
    }
    await rankAndPersistStep(uwDeps, { runId, applicationId: app.id }, []);

    const summary = await buildApplicationResults(db, app.id);
    expect(summary.results).toHaveLength(5);
    expect(summary.nextQuestions[0]!.field).toBe('credit.paynet');
    expect(summary.checking).toBeNull();
    expect(summary.answersChangedSinceCheck).toEqual([]);

    // Editing an answer after the check is reported, so the screen can offer to check again (D-086).
    await createBusinessRepo(db).update(biz.id, { set: { 'guarantor.fico': 725 }, clear: [], source: 'applicant' });
    const edited = await buildApplicationResults(db, app.id);
    expect(edited.answersChangedSinceCheck).toEqual(['guarantor.fico']);

    // A new check that is cancelled part-way leaves the finished results on screen.
    const second = await startUnderwriting(
      { runs: uwDeps.runs as never, markSubmitted: async () => {}, trigger: async () => 'h-2' },
      { applicationId: app.id },
    );
    await deriveFeaturesStep(uwDeps, { runId: second.runId, applicationId: app.id });
    await evaluateBatchStep(uwDeps, { runId: second.runId, applicationId: app.id, lenderIds: [derived.targets[0]!.lenderId] }, 0);
    const midway = await buildApplicationResults(db, app.id);
    expect(midway.checking).toMatchObject({ runId: second.runId, completedLenders: 1, totalLenders: 5 });
    expect(midway.results.every((r) => r.runId === runId)).toBe(true);
  });
});
