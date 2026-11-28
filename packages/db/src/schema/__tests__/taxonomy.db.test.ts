import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { FOREIGN_KEY, pgErrorCode, useTestDb } from '../../../test/helpers';
import { equipmentTypes, industries } from '../taxonomy';

describe('taxonomy', () => {
  const db = useTestDb();

  it('requires a parent to exist, and blocks deleting a parent that has children', async () => {
    expect(await pgErrorCode(db.insert(industries).values({ code: 'otr_trucking', label: 'OTR', parentCode: 'trucking' }))).toBe(
      FOREIGN_KEY,
    );
    await db.insert(industries).values([
      { code: 'trucking', label: 'Trucking' },
      { code: 'otr_trucking', label: 'OTR', parentCode: 'trucking' },
    ]);
    expect(await pgErrorCode(db.delete(industries).where(eq(industries.code, 'trucking')))).toBe(FOREIGN_KEY);
  });

  it('defaults equipment flags to false, with no embedding or provenance yet', async () => {
    const [row] = await db.insert(equipmentTypes).values({ code: 'forklift', label: 'Forklift' }).returning();
    expect(row).toMatchObject({ isVehicle: false, isTitled: false, requiresCdl: false, embedding: null, createdNote: null });
  });
});
