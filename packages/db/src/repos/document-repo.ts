/** The database side of document handling: the DocumentRepo that packages/ingestion expects. */
import { eq } from 'drizzle-orm';
import type { Database } from '../client';
import { policyDocuments } from '../schema';

type PageText = { page: number; text: string };
type Row = typeof policyDocuments.$inferSelect;

export type DocumentRecord = Pick<Row, 'id' | 'lenderId' | 'filename' | 'sha256' | 'storagePath' | 'sizeBytes' | 'pageCount'>;

const toRecord = ({ id, lenderId, filename, sha256, storagePath, sizeBytes, pageCount }: Row): DocumentRecord => ({
  id,
  lenderId,
  filename,
  sha256,
  storagePath,
  sizeBytes,
  pageCount,
});

export function createDocumentRepo(db: Database) {
  const findOne = async (where: ReturnType<typeof eq>) => {
    const [row] = await db.select().from(policyDocuments).where(where).limit(1);
    return row ? toRecord(row) : null;
  };
  return {
    findById: (id: string) => findOne(eq(policyDocuments.id, id)),
    findBySha256: (sha256: string) => findOne(eq(policyDocuments.sha256, sha256)),
    async insert(doc: Omit<DocumentRecord, 'id' | 'pageCount'>) {
      const [row] = await db.insert(policyDocuments).values(doc).onConflictDoNothing({ target: policyDocuments.sha256 }).returning();
      return row ? toRecord(row) : null;
    },
    async savePages(id: string, text: { pageCount: number; pages: PageText[] }) {
      await db.update(policyDocuments).set({ pageCount: text.pageCount, pages: text.pages }).where(eq(policyDocuments.id, id));
    },
    async setLender(id: string, lenderId: string) {
      await db.update(policyDocuments).set({ lenderId }).where(eq(policyDocuments.id, id));
    },
    async findPages(id: string): Promise<PageText[] | null> {
      const [row] = await db.select({ pages: policyDocuments.pages }).from(policyDocuments).where(eq(policyDocuments.id, id)).limit(1);
      return row?.pages ?? null;
    },
  };
}
export type DocumentRepoImpl = ReturnType<typeof createDocumentRepo>;
