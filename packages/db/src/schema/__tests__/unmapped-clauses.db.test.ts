import { describe, expect, it } from 'vitest';
import { CHECK, newLender, newVersion, pgErrorCode, useTestDb } from '../../../test/helpers';
import { unmappedClauses } from '../unmapped-clauses';

describe('unmapped-clauses (D-014)', () => {
  const db = useTestDb();

  it('requires resolvedAt exactly when a resolution is set', async () => {
    const version = await newVersion(db, (await newLender(db)).id);
    const clause = { policyVersionId: version.id, position: 0, sourcePage: 1, sourceQuote: 'Underwriting call', reason: 'subjective' };
    await db.insert(unmappedClauses).values(clause);
    expect(await pgErrorCode(db.insert(unmappedClauses).values({ ...clause, resolution: 'dismissed' }))).toBe(CHECK);
    await db.insert(unmappedClauses).values({ ...clause, resolution: 'dismissed', resolvedAt: new Date() });
  });
});
