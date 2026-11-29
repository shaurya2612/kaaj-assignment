/** The most recent uploads with their lender and latest extraction run, for the upload page's list. */
import { desc, eq, inArray } from 'drizzle-orm';
import type { Database } from '../client';
import { extractionRuns, lenders, policyDocuments } from '../schema';

export async function recentDocuments(db: Database, limit = 20) {
  const runs = await db
    .select({ documentId: extractionRuns.documentId, status: extractionRuns.status, createdAt: extractionRuns.createdAt })
    .from(extractionRuns)
    .orderBy(desc(extractionRuns.createdAt));
  // Documents ordered by their latest run, so a re-uploaded file moves back to the top.
  const latest = new Map<string, (typeof runs)[number]>();
  for (const r of runs) if (!latest.has(r.documentId)) latest.set(r.documentId, r);
  const ids = [...latest.keys()].slice(0, limit);
  if (!ids.length) return [];
  const docs = await db
    .select({ id: policyDocuments.id, filename: policyDocuments.filename, lenderName: lenders.name, pageCount: policyDocuments.pageCount })
    .from(policyDocuments)
    .leftJoin(lenders, eq(lenders.id, policyDocuments.lenderId))
    .where(inArray(policyDocuments.id, ids));
  const byId = new Map(docs.map((d) => [d.id, d]));
  return ids.map((id) => ({ ...byId.get(id)!, status: latest.get(id)!.status, lastRunAt: latest.get(id)!.createdAt }));
}
export type RecentDocument = Awaited<ReturnType<typeof recentDocuments>>[number];
