import { describe, expect, it } from 'vitest';
import { CHECK, UNIQUE, newLender, newVersion, pgErrorCode, useTestDb } from '../../../test/helpers';
import { policyVersions } from '../policy-versions';

describe('policy-versions (D-010)', () => {
  const db = useTestDb();

  it('allows only one published version per lender', async () => {
    const lender = await newLender(db);
    await newVersion(db, lender.id, 1, 'published');
    expect(await pgErrorCode(newVersion(db, lender.id, 2, 'published'))).toBe(UNIQUE);
    // A draft alongside it is fine, and so is another lender's published version.
    await newVersion(db, lender.id, 2, 'draft');
    await newVersion(db, (await newLender(db, 'apex')).id, 1, 'published');
  });

  it('requires publishedAt exactly when the version is not a draft', async () => {
    const { id: lenderId } = await newLender(db);
    const insert = (values: Partial<typeof policyVersions.$inferInsert>) =>
      db.insert(policyVersions).values({ lenderId, versionNo: 1, ...values });
    expect(await pgErrorCode(insert({ status: 'published' }))).toBe(CHECK);
    expect(await pgErrorCode(insert({ status: 'draft', publishedAt: new Date() }))).toBe(CHECK);
  });
});
