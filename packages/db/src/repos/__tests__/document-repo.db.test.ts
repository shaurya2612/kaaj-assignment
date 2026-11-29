import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../../test/helpers';
import { lenders, policyDocuments } from '../../schema';
import { createDocumentRepo } from '../document-repo';

const doc = { lenderId: null, filename: 'stearns.pdf', sha256: 'a'.repeat(64), storagePath: `policies/${'a'.repeat(64)}.pdf`, sizeBytes: 1234 };

describe('createDocumentRepo', () => {
  const db = useTestDb();
  const repo = createDocumentRepo(db);

  it('inserts a document and finds it by id and by sha256', async () => {
    const inserted = await repo.insert(doc);
    expect(inserted).toMatchObject({ ...doc, pageCount: null });
    expect(await repo.findById(inserted!.id)).toEqual(inserted);
    expect(await repo.findBySha256(doc.sha256)).toEqual(inserted);
  });

  it('returns null instead of throwing when the sha256 already exists', async () => {
    await repo.insert(doc);
    expect(await repo.insert({ ...doc, filename: 'again.pdf' })).toBeNull();
    expect(await db.$count(policyDocuments)).toBe(1);
  });

  it('returns null for unknown documents', async () => {
    expect(await repo.findById('00000000-0000-4000-8000-000000000000')).toBeNull();
    expect(await repo.findBySha256('b'.repeat(64))).toBeNull();
  });

  it('saves the page count and per-page text', async () => {
    const { id } = (await repo.insert(doc))!;
    await repo.savePages(id, { pageCount: 2, pages: [{ page: 1, text: 'one' }, { page: 2, text: 'two' }] });
    const [row] = await db.select().from(policyDocuments).where(eq(policyDocuments.id, id));
    expect(row).toMatchObject({ pageCount: 2, pages: [{ page: 1, text: 'one' }, { page: 2, text: 'two' }] });
  });

  it('files a document under a lender', async () => {
    const { id } = (await repo.insert(doc))!;
    const [lender] = await db.insert(lenders).values({ slug: 'acme', name: 'Acme' }).returning();
    await repo.setLender(id, lender!.id);
    expect((await repo.findById(id))?.lenderId).toBe(lender!.id);
  });

  it('finds the saved page text, or null before text extraction', async () => {
    const { id } = (await repo.insert(doc))!;
    expect(await repo.findPages(id)).toBeNull();
    await repo.savePages(id, { pageCount: 1, pages: [{ page: 1, text: 'one' }] });
    expect(await repo.findPages(id)).toEqual([{ page: 1, text: 'one' }]);
  });
});
