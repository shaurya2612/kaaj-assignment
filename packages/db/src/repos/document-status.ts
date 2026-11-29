/**
 * What the upload page shows (D-004): a document and its extraction runs, newest first, each with its
 * status, error and the draft it produced. Read from our database, never from Hatchet.
 */
import { desc, eq, inArray } from 'drizzle-orm';
import type { Database } from '../client';
import { extractionRuns, lenders, policyDocuments, policyVersions } from '../schema';
import { NotFoundError } from './versions/errors';

export async function documentStatus(db: Database, documentId: string) {
  const [doc] = await db
    .select({
      id: policyDocuments.id,
      lenderId: policyDocuments.lenderId,
      lenderName: lenders.name,
      filename: policyDocuments.filename,
      sizeBytes: policyDocuments.sizeBytes,
      pageCount: policyDocuments.pageCount,
      uploadedAt: policyDocuments.uploadedAt,
    })
    .from(policyDocuments)
    .leftJoin(lenders, eq(lenders.id, policyDocuments.lenderId))
    .where(eq(policyDocuments.id, documentId));
  if (!doc) throw new NotFoundError('document', documentId);

  const runs = await db
    .select({
      id: extractionRuns.id,
      status: extractionRuns.status,
      error: extractionRuns.error,
      model: extractionRuns.model,
      promptVersion: extractionRuns.promptVersion,
      hatchetRunId: extractionRuns.hatchetRunId,
      createdAt: extractionRuns.createdAt,
      startedAt: extractionRuns.startedAt,
      finishedAt: extractionRuns.finishedAt,
    })
    .from(extractionRuns)
    .where(eq(extractionRuns.documentId, documentId))
    .orderBy(desc(extractionRuns.createdAt));
  const drafts = runs.length
    ? await db
        .select({ id: policyVersions.id, runId: policyVersions.extractionRunId })
        .from(policyVersions)
        .where(inArray(policyVersions.extractionRunId, runs.map((r) => r.id)))
    : [];
  const draftOf = new Map(drafts.map((d) => [d.runId, d.id]));
  return { ...doc, runs: runs.map((r) => ({ ...r, draftVersionId: draftOf.get(r.id) ?? null })) };
}
export type DocumentStatus = Awaited<ReturnType<typeof documentStatus>>;
