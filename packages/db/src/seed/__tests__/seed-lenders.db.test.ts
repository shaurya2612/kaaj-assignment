import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../../test/helpers';
import { SEED } from '../../../test/lender-seed';
import { createLenderRepo } from '../../repos/lender-repo';
import { loadVersion, toPortablePolicy } from '../../repos/versions';
import { fieldDefinitions } from '../../schema';
import { readLenderSeeds } from '../lender-seed-files';
import { seedLenders } from '../seed-lenders';
import { seedStartingData } from '../seed-starting-data';
import { loadStartingData } from '../starting-data';
import { SEED_CHANGE_NOTE } from '../save-seed-version';

describe('seedLenders', () => {
  const db = useTestDb();

  it('publishes each lender’s policy with its new questions, decisions and notes (D-063)', async () => {
    expect(await seedLenders(db, [SEED])).toEqual([{ slug: 'north-bank', outcome: 'published', fieldsAdded: 1 }]);
    const [lender] = await createLenderRepo(db).list();
    expect(lender).toMatchObject({ name: 'North Bank', publishedVersion: { versionNo: 1, changeNote: SEED_CHANGE_NOTE, sourceDocumentId: null } });
    const view = await loadVersion(db, lender!.publishedVersion!.id);
    expect(toPortablePolicy(view).rules).toEqual(SEED.policy.rules);
    expect(view.unmapped.map((c) => c.resolution)).toEqual(['new_field', null, 'dismissed']);
    expect(view.unmapped[0]!.resolvedRuleId).toBe(view.rules[2]!.id);
    expect(view.rules[3]!.reviewerSource).toBe('Lender email, 1 Dec');
    const [field] = await db.select().from(fieldDefinitions).where(eq(fieldDefinitions.key, 'guarantor.owns_home'));
    expect(field).toMatchObject({ status: 'active', tier: 'extended' });
  });

  it('changes nothing when seeded twice', async () => {
    await seedLenders(db, [SEED]);
    expect(await seedLenders(db, [SEED])).toEqual([{ slug: 'north-bank', outcome: 'unchanged', fieldsAdded: 0 }]);
    expect((await createLenderRepo(db).list())[0]!.versions).toHaveLength(1);
  });

  it('publishes a changed seed as the next version, replacing the old one', async () => {
    await seedLenders(db, [SEED]);
    const changed = { ...SEED, policy: { ...SEED.policy, rules: SEED.policy.rules.map((r, i) => (i === 0 ? { ...r, value: 720 } : r)) } };
    expect(await seedLenders(db, [changed as typeof SEED])).toEqual([{ slug: 'north-bank', outcome: 'published', fieldsAdded: 0 }]);
    const [lender] = await createLenderRepo(db).list();
    expect(lender!.versions.map((v) => [v.versionNo, v.status])).toEqual([[2, 'published'], [1, 'archived']]);
  });

  it('publishes all five committed lender policies on a fresh catalog, as `pnpm db:seed` does', async () => {
    await seedStartingData(db, loadStartingData());
    const results = await seedLenders(db, readLenderSeeds());
    expect(results.map((r) => [r.slug, r.outcome])).toEqual([
      ['advantage-financing', 'published'],
      ['apex-commercial-capital', 'published'],
      ['citizens-bank', 'published'],
      ['falcon-equipment-finance', 'published'],
      ['stearns-bank', 'published'],
    ]);
    const lenders = await createLenderRepo(db).list();
    expect(lenders.every((l) => l.publishedVersion?.versionNo === 1)).toBe(true);
    expect((await seedLenders(db, readLenderSeeds())).every((r) => r.outcome === 'unchanged')).toBe(true);
  });
});
