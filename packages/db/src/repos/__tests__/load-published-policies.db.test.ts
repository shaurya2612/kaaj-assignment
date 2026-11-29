import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { unmappedClauses } from '../../schema';
import { loadStartingData, readLenderSeeds, seedLenders, seedStartingData } from '../../seed';
import { newLender, newVersion, saveTestDraft, useTestDb } from '../../../test/helpers';
import { resolveClause } from '../versions/resolve-clause';
import { publishVersion } from '../versions/publish-version';
import { loadPublishedPolicies } from '../load-published-policies';

describe('loadPublishedPolicies', () => {
  const db = useTestDb();

  it('loads only published versions in at most three queries and filters by lenderIds', async () => {
    const draft = await saveTestDraft(db);
    const clauses = await db.select().from(unmappedClauses).where(eq(unmappedClauses.policyVersionId, draft.policyVersionId));
    await resolveClause(db, clauses[0]!.id, { resolution: 'manual_check' });
    await publishVersion(db, draft.policyVersionId);

    const otherLender = await newLender(db, 'draft-only');
    await newVersion(db, otherLender.id, 1, 'draft');

    let queryCount = 0;
    const countedDb = {
      select: ((...args: unknown[]) => {
        queryCount += 1;
        return (db.select as (...a: unknown[]) => unknown)(...args);
      }) as typeof db.select,
    };

    const all = await loadPublishedPolicies(countedDb);
    expect(queryCount).toBe(3);
    expect(all).toHaveLength(1);
    expect(all[0]!.lenderId).toBe(draft.lenderId);
    expect(all[0]!.policy.programs.map((p) => p.key)).toEqual(['gold', 'silver']);
    expect(all[0]!.policy.rules.length).toBeGreaterThanOrEqual(3);
    expect(all[0]!.policy.unmapped).toEqual([]);

    expect(await loadPublishedPolicies(db, [otherLender.id])).toEqual([]);
    expect(await loadPublishedPolicies(db, [])).toEqual([]);
  });

  it('loads all 5 seeded lender policies in 3 queries', async () => {
    await seedStartingData(db, loadStartingData());
    await seedLenders(db, readLenderSeeds());

    let queryCount = 0;
    const countedDb = {
      select: ((...args: unknown[]) => {
        queryCount += 1;
        return (db.select as (...a: unknown[]) => unknown)(...args);
      }) as typeof db.select,
    };

    const policies = await loadPublishedPolicies(countedDb);
    expect(queryCount).toBe(3);
    expect(policies).toHaveLength(5);
    expect(policies.every((p) => p.policy.rules.length > 0 && p.fieldImpact !== null)).toBe(true);
  });
});
