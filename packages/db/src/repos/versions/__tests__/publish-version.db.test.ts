import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { saveTestDraft, useTestDb } from '../../../../test/helpers';
import { policyVersions, rules } from '../../../schema';
import { cloneVersion } from '../clone-version';
import { loadVersion } from '../load-version';
import { publishVersion } from '../publish-version';

describe('publishVersion', () => {
  const db = useTestDb();

  it('refuses while an unmapped requirement is open (D-038)', async () => {
    const { policyVersionId } = await saveTestDraft(db);
    await expect(publishVersion(db, policyVersionId)).rejects.toMatchObject({ code: 'publish_blocked' });
  });

  it('publishes, stores the field impact, deletes rejected rules, and archives the previous version', async () => {
    const { policyVersionId, lenderId } = await saveTestDraft(db, { unmapped: [] });
    const [silver] = (await loadVersion(db, policyVersionId)).rules.slice(1);
    await db.update(rules).set({ reviewStatus: 'rejected' }).where(eq(rules.id, silver!.id));
    expect(await publishVersion(db, policyVersionId)).toEqual({ lenderId, archivedVersionId: null });
    const published = await loadVersion(db, policyVersionId);
    expect(published).toMatchObject({ status: 'published', publishedAt: expect.any(Date), fieldImpact: expect.any(Object) });
    expect(published.rules).toHaveLength(2);

    const { policyVersionId: next } = await cloneVersion(db, policyVersionId);
    expect(await publishVersion(db, next)).toEqual({ lenderId, archivedVersionId: policyVersionId });
    const [old] = await db.select().from(policyVersions).where(eq(policyVersions.id, policyVersionId));
    expect(old).toMatchObject({ status: 'archived', publishedAt: expect.any(Date) });
  });

  it('refuses to publish a version that is not a draft', async () => {
    const { policyVersionId } = await saveTestDraft(db, { unmapped: [] });
    await publishVersion(db, policyVersionId);
    await expect(publishVersion(db, policyVersionId)).rejects.toMatchObject({ code: 'not_draft' });
  });
});
