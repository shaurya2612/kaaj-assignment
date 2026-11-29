import { beforeEach, describe, expect, it } from 'vitest';
import { draftWithProvisionalField, seedVectorEmbedder, useTestDb } from '../../../test/helpers';
import { loadStartingData, seedStartingData } from '../../seed';
import { searchFields } from '../search-fields';

describe('searchFields', () => {
  const db = useTestDb();
  beforeEach(async () => {
    await seedStartingData(db, loadStartingData());
  });

  it('ranks an exact label match first', async () => {
    const embedder = seedVectorEmbedder({ 'Guarantor credit score': 'field:credit.paynet' });
    const [res] = await searchFields(db, embedder, [{ phrase: 'Guarantor credit score' }]);
    expect(res!.matches[0]).toMatchObject({ key: 'guarantor.fico', exact: true, score: 1 });
  });

  it('doesn’t find a draft’s provisional question, even by its exact label (D-056)', async () => {
    const { key } = await draftWithProvisionalField(db);
    const [res] = await searchFields(db, seedVectorEmbedder({ 'Owns home': 'field:guarantor.fico' }), [{ phrase: 'Owns home' }]);
    expect(res!.matches.map((m) => m.key)).not.toContain(key);
  });

  it('merges the lender phrase and the model description, so either one can find the field (D-036)', async () => {
    const embedder = seedVectorEmbedder({ 'Comp Debt': 'field:loan.amount', 'largest comparable business credit': 'field:credit.largest_comparable_credit' });
    const [res] = await searchFields(db, embedder, [{ phrase: 'Comp Debt', description: 'largest comparable business credit' }]);
    const keys = res!.matches.map((m) => m.key);
    expect(keys.slice(0, 2)).toEqual(expect.arrayContaining(['loan.amount', 'credit.largest_comparable_credit']));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('includes derived fields, so rules can use time in business directly', async () => {
    const embedder = seedVectorEmbedder({ TIB: 'field:business.years_in_business' });
    const [res] = await searchFields(db, embedder, [{ phrase: 'TIB' }]);
    expect(res!.matches[0]).toMatchObject({ key: 'business.years_in_business', tier: 'derived' });
  });
});
