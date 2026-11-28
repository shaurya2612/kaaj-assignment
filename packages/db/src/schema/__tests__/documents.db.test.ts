import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { UNIQUE, pgErrorCode, useTestDb } from '../../../test/helpers';
import { extractionRuns, policyDocuments } from '../documents';

describe('documents', () => {
  const db = useTestDb();
  const doc = { filename: 'a.pdf', sha256: 'abc123', storagePath: 'storage/a.pdf', sizeBytes: 10 };

  it('rejects the same file uploaded twice (same sha256)', async () => {
    await db.insert(policyDocuments).values(doc);
    expect(await pgErrorCode(db.insert(policyDocuments).values({ ...doc, filename: 'b.pdf' }))).toBe(UNIQUE);
  });

  it('deletes extraction runs with their document', async () => {
    const [saved] = await db.insert(policyDocuments).values(doc).returning();
    await db.insert(extractionRuns).values({ documentId: saved!.id });
    await db.delete(policyDocuments).where(eq(policyDocuments.id, saved!.id));
    expect(await db.select().from(extractionRuns)).toEqual([]);
  });
});
