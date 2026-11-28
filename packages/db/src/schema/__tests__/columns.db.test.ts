import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { newLender, useTestDb } from '../../../test/helpers';
import { lenders } from '../lenders';

describe('columns', () => {
  const db = useTestDb();

  it('updatedAt is refreshed on update; createdAt is not', async () => {
    const lender = await newLender(db);
    await new Promise((r) => setTimeout(r, 20));
    const [updated] = await db.update(lenders).set({ name: 'Renamed' }).where(eq(lenders.id, lender.id)).returning();
    expect(updated!.createdAt).toEqual(lender.createdAt);
    expect(updated!.updatedAt.getTime()).toBeGreaterThan(lender.updatedAt.getTime());
  });
});
