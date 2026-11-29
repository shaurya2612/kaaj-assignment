import { describe, expect, it } from 'vitest';
import { newLender, newVersion, useTestDb } from '../../../test/helpers';
import { createLenderRepo } from '../lender-repo';

describe('createLenderRepo', () => {
  const db = useTestDb();
  const repo = createLenderRepo(db);

  it('creates lenders and refuses a slug that exists', async () => {
    expect(await repo.create({ slug: 'acme', name: 'Acme' })).toMatchObject({ slug: 'acme', name: 'Acme' });
    await expect(repo.create({ slug: 'acme', name: 'Again' })).rejects.toMatchObject({ code: 'duplicate' });
  });

  it('lists lenders with their versions newest first and the published one', async () => {
    const lender = await newLender(db, 'acme');
    const v1 = await newVersion(db, lender.id, 1, 'published');
    const v2 = await newVersion(db, lender.id, 2);
    const [listed] = await repo.list();
    expect(listed!.versions.map((v) => v.id)).toEqual([v2.id, v1.id]);
    expect(listed!.publishedVersion?.id).toBe(v1.id);
    expect((await repo.versions(lender.id)).map((v) => v.versionNo)).toEqual([2, 1]);
    expect(await repo.publishedVersionId(lender.id)).toBe(v1.id);
  });

  it('gets a lender by id, and finds or creates one by slug (D-051)', async () => {
    const made = await repo.ensure({ slug: 'harbor-point', name: 'Harbor Point' });
    expect(made.created).toBe(true);
    expect(await repo.ensure({ slug: 'harbor-point', name: 'HARBOR POINT' })).toEqual({ ...made, created: false });
    expect((await repo.get(made.id)).name).toBe('Harbor Point');
    await expect(repo.get('00000000-0000-4000-8000-000000000000')).rejects.toMatchObject({ name: 'NotFoundError' });
  });

  it('removes a lender only while nothing uses it', async () => {
    const unused = await repo.ensure({ slug: 'unused', name: 'Unused' });
    expect(await repo.removeIfUnused(unused.id)).toBe(true);
    await expect(repo.get(unused.id)).rejects.toMatchObject({ name: 'NotFoundError' });
    const used = await newLender(db, 'used');
    await newVersion(db, used.id, 1);
    expect(await repo.removeIfUnused(used.id)).toBe(false);
  });

  it('404s for an unknown lender, and has no published version for a new one', async () => {
    await expect(repo.versions('00000000-0000-4000-8000-000000000000')).rejects.toMatchObject({ name: 'NotFoundError' });
    expect(await repo.publishedVersionId((await newLender(db, 'new')).id)).toBeNull();
  });
});
