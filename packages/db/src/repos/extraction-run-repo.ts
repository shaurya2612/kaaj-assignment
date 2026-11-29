/**
 * Extraction runs: one per attempt to turn a document into a draft. Our database, not Hatchet, is the
 * source of truth for a run's status (D-004); each workflow step records its progress here.
 */
import type { ExtractionStatus } from '@lender-match/core';
import { eq } from 'drizzle-orm';
import type { Database } from '../client';
import { extractionRuns } from '../schema';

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
  };
}
export type ExtractionRunRepo = ReturnType<typeof createExtractionRunRepo>;
