import { createApplicationRepo, createBusinessRepo, loadStartingData, readLenderSeeds, seedLenders, seedStartingData } from '@lender-match/db';
import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../../packages/db/test/helpers';
import { affectedLendersForFields, saveFollowUpAnswers } from '../follow-up-answers';

describe('follow-up-answers service', () => {
  const db = useTestDb();

  it('routes profile and deal follow-up answers to their owners and finds affected lenders', async () => {
    await seedStartingData(db, loadStartingData());
    await seedLenders(db, readLenderSeeds());

    const biz = await createBusinessRepo(db).create({ name: 'Rivera Co', answers: { 'guarantor.fico': 715 } });
    const app = await createApplicationRepo(db).create(biz.id, { set: { 'loan.amount': 100000 } });

    const res = await saveFollowUpAnswers(db, app.id, { 'credit.paynet': 680, 'equipment.mileage': 90000 });
    expect(res.savedKeys.sort()).toEqual(['credit.paynet', 'equipment.mileage']);
    expect(res.affectedLenderIds.length).toBeGreaterThanOrEqual(3);

    const updatedApp = await createApplicationRepo(db).get(app.id);
    expect(updatedApp.profileAnswers['credit.paynet']).toBe(680);
    expect(updatedApp.dealAnswers['equipment.mileage']).toBe(90000);

    const mileageLenders = await affectedLendersForFields(db, ['equipment.mileage']);
    expect(mileageLenders.length).toBeGreaterThanOrEqual(1);
  });
});
