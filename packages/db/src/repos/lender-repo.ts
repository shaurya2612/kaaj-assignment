/** Lenders and their versions, for the lenders page. */
import { and, asc, desc, eq } from 'drizzle-orm';
import type { Database } from '../client';
import { lenders, policyDocuments, policyVersions, programs } from '../schema';
import { ConflictError, NotFoundError } from './versions/errors';

export type VersionSummary = Pick<
  typeof policyVersions.$inferSelect,
  'id' | 'versionNo' | 'status' | 'changeNote' | 'sourceDocumentId' | 'publishedAt' | 'createdAt'
>;

const summary = {
  id: policyVersions.id,
  versionNo: policyVersions.versionNo,
  status: policyVersions.status,
  changeNote: policyVersions.changeNote,
  sourceDocumentId: policyVersions.sourceDocumentId,
  publishedAt: policyVersions.publishedAt,
  createdAt: policyVersions.createdAt,
};

export function createLenderRepo(db: Database) {
  return {
    /** Every lender with its versions, newest first. */
    async list() {
      const [all, versions] = await Promise.all([
        db.select().from(lenders).orderBy(lenders.name),
        db.select({ ...summary, lenderId: policyVersions.lenderId }).from(policyVersions).orderBy(desc(policyVersions.versionNo)),
      ]);
      return all.map((l) => {
        const own = versions.filter((v) => v.lenderId === l.id).map(({ lenderId: _l, ...v }) => v);
        return { ...l, publishedVersion: own.find((v) => v.status === 'published') ?? null, versions: own };
      });
    },
    async create(input: { slug: string; name: string; website?: string | null; notes?: string | null }) {
      const [row] = await db.insert(lenders).values(input).onConflictDoNothing({ target: lenders.slug }).returning();
      if (!row) throw new ConflictError('duplicate', `a lender with slug "${input.slug}" already exists`);
      return row;
    },
    async get(lenderId: string) {
      const [row] = await db.select().from(lenders).where(eq(lenders.id, lenderId));
      if (!row) throw new NotFoundError('lender', lenderId);
      return row;
    },
    /** The lender with this slug, created with this name if there is none (D-051). */
    async ensure(input: { slug: string; name: string }) {
      const [created] = await db.insert(lenders).values(input).onConflictDoNothing({ target: lenders.slug }).returning();
      if (created) return { ...created, created: true };
      const [row] = await db.select().from(lenders).where(eq(lenders.slug, input.slug));
      return { ...row!, created: false };
    },
    /** Deletes a lender that has no documents or versions, e.g. one made for an upload that was refused. */
    async removeIfUnused(lenderId: string) {
      const used = (await db.$count(policyDocuments, eq(policyDocuments.lenderId, lenderId))) + (await db.$count(policyVersions, eq(policyVersions.lenderId, lenderId)));
      if (!used) await db.delete(lenders).where(eq(lenders.id, lenderId));
      return !used;
    },
    async versions(lenderId: string): Promise<VersionSummary[]> {
      const [lender] = await db.select({ id: lenders.id }).from(lenders).where(eq(lenders.id, lenderId));
      if (!lender) throw new NotFoundError('lender', lenderId);
      return db.select(summary).from(policyVersions).where(eq(policyVersions.lenderId, lenderId)).orderBy(desc(policyVersions.versionNo));
    },
    /** The lender's published version, if any: what a new draft is compared with (D-048). */
    async publishedVersionId(lenderId: string): Promise<string | null> {
      const [row] = await db
        .select({ id: policyVersions.id })
        .from(policyVersions)
        .where(and(eq(policyVersions.lenderId, lenderId), eq(policyVersions.status, 'published')));
      return row?.id ?? null;
    },
    /** Program names on the lender's published version (never drafts, D-056), in rank order (D-098). */
    async publishedProgramNames(lenderId: string): Promise<string[]> {
      const rows = await db
        .select({ name: programs.name })
        .from(programs)
        .innerJoin(policyVersions, eq(programs.policyVersionId, policyVersions.id))
        .where(and(eq(policyVersions.lenderId, lenderId), eq(policyVersions.status, 'published')))
        .orderBy(asc(programs.rank), asc(programs.name));
      return rows.map((r) => r.name);
    },
  };
}
export type LenderRepo = ReturnType<typeof createLenderRepo>;
