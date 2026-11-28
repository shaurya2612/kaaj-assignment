import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { CHECK, UNIQUE, newLender, newProgram, newVersion, pgErrorCode, useTestDb } from '../../../test/helpers';
import { policyVersions } from '../policy-versions';
import { programs } from '../programs';

describe('programs (D-020)', () => {
  const db = useTestDb();

  it('needs a positive rank and a key unique within the version', async () => {
    const version = await newVersion(db, (await newLender(db)).id);
    expect(await pgErrorCode(db.insert(programs).values({ policyVersionId: version.id, key: 'a', name: 'A', rank: 0 }))).toBe(CHECK);
    await newProgram(db, version.id, 'tier_1');
    expect(await pgErrorCode(newProgram(db, version.id, 'tier_1'))).toBe(UNIQUE);
  });

  it('is deleted with its version', async () => {
    const version = await newVersion(db, (await newLender(db)).id);
    await newProgram(db, version.id);
    await db.delete(policyVersions).where(eq(policyVersions.id, version.id));
    expect(await db.select().from(programs)).toEqual([]);
  });
});
