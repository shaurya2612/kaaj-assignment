/**
 * Extraction runs: one per attempt to turn a document into a draft. Our database, not Hatchet, is the
 * source of truth for a run's status (D-004); each workflow step records its progress here.
 */
import type { ExtractionStatus } from '@lender-match/core';
import { and, desc, eq, isNotNull, ne } from 'drizzle-orm';
import type { Database } from '../client';
import { extractionRuns, lenders, policyDocuments } from '../schema';

export type ExtractionRun = typeof extractionRuns.$inferSelect;
export type ReadBack = NonNullable<ExtractionRun['readBack']>;

export function createExtractionRunRepo(db: Database) {
  const update = async (id: string, values: Partial<typeof extractionRuns.$inferInsert>) => {
    await db.update(extractionRuns).set(values).where(eq(extractionRuns.id, id));
  };
  return {
    async create(documentId: string): Promise<ExtractionRun> {
      const [run] = await db.insert(extractionRuns).values({ documentId }).returning();
      return run!;
    },
    async get(id: string): Promise<ExtractionRun | null> {
      const [run] = await db.select().from(extractionRuns).where(eq(extractionRuns.id, id)).limit(1);
      return run ?? null;
    },
    setHatchetRunId: (id: string, hatchetRunId: string) => update(id, { hatchetRunId }),
    /** Moves the run to a new status; the first step to start also records the start time. */
    async setStatus(id: string, status: ExtractionStatus) {
      const run = await this.get(id);
      await update(id, { status, ...(run && !run.startedAt ? { startedAt: new Date() } : {}), error: null });
    },
    saveExtraction: (id: string, result: { model: string; promptVersion: string; rawOutput: unknown }) => update(id, result),
    saveReadBack: (id: string, readBack: ReadBack) => update(id, { readBack }),
    finish: (id: string) => update(id, { status: 'pending_review', finishedAt: new Date(), error: null }),
    fail: (id: string, error: string) => update(id, { status: 'failed', finishedAt: new Date(), error }),
    /** The model's output from a lender's latest run that didn't fail, for `pnpm eval:extraction`. */
    async latestOutputForLender(slug: string): Promise<{ runId: string; model: string | null; rawOutput: unknown } | null> {
      const [row] = await db
        .select({ runId: extractionRuns.id, model: extractionRuns.model, rawOutput: extractionRuns.rawOutput })
        .from(extractionRuns)
        .innerJoin(policyDocuments, eq(policyDocuments.id, extractionRuns.documentId))
        .innerJoin(lenders, eq(lenders.id, policyDocuments.lenderId))
        .where(and(eq(lenders.slug, slug), ne(extractionRuns.status, 'failed'), isNotNull(extractionRuns.rawOutput)))
        .orderBy(desc(extractionRuns.createdAt))
        .limit(1);
      return row ?? null;
    },
  };
}
export type ExtractionRunRepo = ReturnType<typeof createExtractionRunRepo>;
