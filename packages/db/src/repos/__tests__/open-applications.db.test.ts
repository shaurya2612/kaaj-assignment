import { describe, expect, it } from 'vitest';
import { loadStartingData, seedStartingData } from '../../seed';
import { newLender, newVersion, useTestDb } from '../../../test/helpers';
import { createApplicationRepo } from '../application-repo';
import { createBusinessRepo } from '../business-repo';
import { createMatchResultRepo } from '../match-result-repo';
import { createRunRepo } from '../run-repo';
import {
  listLatestResultsForLender,
  listOpenSubmittedApplications,
  loadMatchingCatalog,
  markApplicationSubmitted,
} from '../open-applications';

describe('open-applications helpers', () => {
  const db = useTestDb();
  const businesses = createBusinessRepo(db);
  const apps = createApplicationRepo(db);
  const runs = createRunRepo(db);
  const results = createMatchResultRepo(db);

  it('submits drafts, lists open submitted apps with merged answers, loads full matching catalog, and fetches latest lender results', async () => {
    await seedStartingData(db, loadStartingData());
    const { catalog, taxonomy } = await loadMatchingCatalog(db);
    expect(catalog.some((f) => f.key === 'guarantor.fico')).toBe(true);
    const class8 = taxonomy.equipmentTypes.find((e) => e.code === 'class_8_truck');
    expect(class8).toMatchObject({ isTitled: true, requiresCdl: true });

    const biz = await businesses.create({ name: 'Rivera Co', answers: { 'guarantor.fico': 720 } });
    const app1 = await apps.create(biz.id, { set: { 'loan.amount': 120000 } });
    const app2 = await apps.create(biz.id, { set: { 'loan.amount': 50000 } });

    await markApplicationSubmitted(db, app1.id);
    await apps.withdraw(app2.id);
    await expect(markApplicationSubmitted(db, app2.id)).rejects.toMatchObject({ name: 'ConflictError', code: 'withdrawn' });

    const open = await listOpenSubmittedApplications(db);
    expect(open).toHaveLength(1);
    expect(open[0]).toMatchObject({ id: app1.id, answers: { 'guarantor.fico': 720, 'loan.amount': 120000 } });

    const lender = await newLender(db, 'stearns');
    const version = await newVersion(db, lender.id, 1, 'published');
    const run1 = await runs.create({ applicationId: app1.id });
    const run2 = await runs.create({ applicationId: app1.id, kind: 'recheck' });
    await results.upsertBatch(run1.id, [
      { lenderId: lender.id, policyVersionId: version.id, status: 'ineligible', eligible: false, summary: 'No', fitScore: 0 },
    ]);
    await results.upsertBatch(run2.id, [
      { lenderId: lender.id, policyVersionId: version.id, status: 'eligible', eligible: true, summary: 'Yes', fitScore: 82 },
    ]);

    await runs.setStatus(run1.id, 'completed');
    await runs.setStatus(run2.id, 'completed');

    const latest = await listLatestResultsForLender(db, lender.id);
    expect(latest.get(app1.id)).toMatchObject({ status: 'eligible', fitScore: 82 });

    // A newer run that hasn't finished is never carried over to a new policy version (D-086).
    const run3 = await runs.create({ applicationId: app1.id });
    await results.upsertBatch(run3.id, [
      { lenderId: lender.id, policyVersionId: version.id, status: 'ineligible', eligible: false, summary: 'Partial', fitScore: 0 },
    ]);
    expect((await listLatestResultsForLender(db, lender.id)).get(app1.id)).toMatchObject({ runId: run2.id, fitScore: 82 });
  });
});
