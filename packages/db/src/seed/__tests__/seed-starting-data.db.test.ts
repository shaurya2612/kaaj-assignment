import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../../test/helpers';
import { equipmentTypes, fieldDefinitions, industries, taxonomyTerms } from '../../schema';
import { seedStartingData } from '../seed-starting-data';
import { termRows } from '../term-rows';
import { loadStartingData } from '../starting-data';

describe('seedStartingData', () => {
  const db = useTestDb();
  const data = loadStartingData();

  it('writes every field and taxonomy entry, with parents and flags', async () => {
    const counts = await seedStartingData(db, data);
    expect(counts).toEqual({
      fields: data.fields.length,
      industries: data.industries.length,
      equipmentTypes: data.equipmentTypes.length,
      terms: termRows(data).length,
      vectors: data.fields.length + data.industries.length + data.equipmentTypes.length,
    });
    expect(await db.$count(taxonomyTerms)).toBe(termRows(data).length);
    expect(await db.$count(fieldDefinitions)).toBe(data.fields.length);

    const [dump] = await db.select().from(equipmentTypes).where(eq(equipmentTypes.code, 'dump_truck_tandem'));
    expect(dump).toMatchObject({ parentCode: 'dump_truck', isVehicle: true, isTitled: true, requiresCdl: true });

    const [date] = await db
      .select()
      .from(fieldDefinitions)
      .where(eq(fieldDefinitions.key, 'guarantor.bankruptcy_discharge_date'));
    expect(date?.askWhen).toEqual({ '==': [{ var: 'guarantor.has_bankruptcy' }, true] });
  });

  it('is idempotent and overwrites edited rows with the seed values', async () => {
    await seedStartingData(db, data);
    await db.update(industries).set({ label: 'edited' }).where(eq(industries.code, 'trucking'));
    await seedStartingData(db, data);

    expect(await db.$count(industries)).toBe(data.industries.length);
    const [trucking] = await db.select().from(industries).where(eq(industries.code, 'trucking'));
    expect(trucking?.label).toBe('Trucking');
  });

  it('keeps fields that are not in the seed, such as extended fields added in review', async () => {
    await db.insert(fieldDefinitions).values({
      key: 'equipment.mileage',
      label: 'Mileage',
      question: 'Mileage?',
      inputType: 'number',
      tier: 'extended',
      scope: 'deal',
    });
    await seedStartingData(db, data);
    expect(await db.$count(fieldDefinitions, eq(fieldDefinitions.key, 'equipment.mileage'))).toBe(1);
  });

  it('stores normalised field labels for exact search, and never overwrites a reviewer-confirmed term (D-037)', async () => {
    await seedStartingData(db, data);
    const [fico] = await db.select().from(fieldDefinitions).where(eq(fieldDefinitions.key, 'guarantor.fico'));
    expect(fico?.labelNormalized).toBe('guarantor credit score');

    await db.update(taxonomyTerms).set({ source: 'reviewer', industryCode: 'trucking' }).where(eq(taxonomyTerms.termNormalized, 'otr'));
    await seedStartingData(db, data);
    const [otr] = await db.select().from(taxonomyTerms).where(eq(taxonomyTerms.termNormalized, 'otr'));
    expect(otr).toMatchObject({ source: 'reviewer', industryCode: 'trucking' });
  });
});
