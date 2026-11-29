import { beforeEach, describe, expect, it } from 'vitest';
import { draftWithProvisionalField, useTestDb } from '../../../test/helpers';
import { loadStartingData, seedStartingData } from '../../seed';
import { browseTaxonomy, listFields } from '../browse';

describe('browseTaxonomy', () => {
  const db = useTestDb();
  beforeEach(async () => {
    await seedStartingData(db, loadStartingData());
  });

  it('lists top-level codes with how many children each has', async () => {
    const top = await browseTaxonomy(db, 'equipment', null);
    // Class 8, vocational, medium-duty and light-duty; dump trucks sit under vocational (D-033).
    expect(top.find((n) => n.code === 'trucks')).toMatchObject({ childCount: 4 });
    expect(top.some((n) => n.code === 'class_8_truck')).toBe(false);
  });

  it('walks down one level at a time', async () => {
    expect((await browseTaxonomy(db, 'equipment', 'dump_truck')).map((n) => n.code)).toEqual(['dump_truck_single_axle', 'dump_truck_tandem']);
    expect(await browseTaxonomy(db, 'industry', 'cannabis')).toEqual([]);
  });
});

describe('listFields', () => {
  const db = useTestDb();
  beforeEach(async () => {
    await seedStartingData(db, loadStartingData());
  });

  it("lists one group's fields, core before derived", async () => {
    const fields = await listFields(db, 'credit');
    expect(fields.map((f) => f.key)).toEqual(['credit.largest_comparable_credit', 'credit.paynet', 'credit.recent_contract_count', 'credit.comparable_credit_ratio']);
  });

  it('leaves out a draft’s provisional questions (D-056)', async () => {
    const { key } = await draftWithProvisionalField(db);
    expect((await listFields(db, 'guarantor')).map((f) => f.key)).not.toContain(key);
  });
});
