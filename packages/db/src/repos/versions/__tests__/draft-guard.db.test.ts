import { describe, expect, it } from 'vitest';
import { newLender, newVersion, saveTestDraft, useTestDb } from '../../../../test/helpers';
import { programIdFor, requireDraft } from '../draft-guard';

describe('requireDraft', () => {
  const db = useTestDb();

  it('returns a draft, and refuses published versions and unknown ids (D-010)', async () => {
    const { policyVersionId } = await saveTestDraft(db);
    await db.transaction(async (tx) => expect((await requireDraft(tx, policyVersionId)).status).toBe('draft'));
    const lender = await newLender(db, 'other');
    const published = await newVersion(db, lender.id, 1, 'published');
    await expect(db.transaction((tx) => requireDraft(tx, published.id))).rejects.toMatchObject({ name: 'ConflictError', code: 'not_draft' });
    await expect(db.transaction((tx) => requireDraft(tx, '00000000-0000-4000-8000-000000000000'))).rejects.toMatchObject({ name: 'NotFoundError' });
  });
});

describe('programIdFor', () => {
  const db = useTestDb();

  it("finds a program's row id by key, null for lender-wide, and refuses unknown keys", async () => {
    const { policyVersionId } = await saveTestDraft(db);
    await db.transaction(async (tx) => {
      expect(await programIdFor(tx, policyVersionId, 'gold')).toEqual(expect.any(String));
      expect(await programIdFor(tx, policyVersionId, null)).toBeNull();
      await expect(programIdFor(tx, policyVersionId, 'platinum')).rejects.toMatchObject({ name: 'InvalidError' });
    });
  });
});
