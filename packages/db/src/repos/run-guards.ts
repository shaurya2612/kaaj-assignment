/** Run guards: find an application's open run, and claim a re-check run once per version (D-086). */
import { and, desc, eq, inArray, isNotNull } from 'drizzle-orm';
import type { Database } from '../client';
import { underwritingRuns } from '../schema';

type RunRow = typeof underwritingRuns.$inferSelect;

/** Statuses of a run that hasn't finished yet. */
export const OPEN_RUN_STATUSES = ['queued', 'validating', 'evaluating'] as const;

export function createRunGuards(db: Database) {
  return {
    /** The newest run for an application that hasn't finished, or null. */
    async openRun(applicationId: string): Promise<RunRow | null> {
      const [row] = await db
        .select()
        .from(underwritingRuns)
        .where(and(eq(underwritingRuns.applicationId, applicationId), inArray(underwritingRuns.status, [...OPEN_RUN_STATUSES])))
        .orderBy(desc(underwritingRuns.createdAt))
        .limit(1);
      return row ?? null;
    },

    /** The newest finished run that saved the answers it checked (carried-over re-checks save none). */
    async latestCheckedSnapshot(applicationId: string): Promise<RunRow | null> {
      const [row] = await db
        .select()
        .from(underwritingRuns)
        .where(
          and(
            eq(underwritingRuns.applicationId, applicationId),
            eq(underwritingRuns.status, 'completed'),
            isNotNull(underwritingRuns.features),
          ),
        )
        .orderBy(desc(underwritingRuns.createdAt))
        .limit(1);
      return row ?? null;
    },

    /**
     * Creates the re-check run for one application against one published version, or returns the one a
     * previous attempt created. `created` is false on a retry, so the caller can skip finished work.
     */
    async claimRecheckRun(input: {
      applicationId: string;
      lenderId: string;
      versionId: string;
      asOf: Date;
    }): Promise<{ run: RunRow; created: boolean }> {
      const [inserted] = await db
        .insert(underwritingRuns)
        .values({
          applicationId: input.applicationId,
          kind: 'recheck',
          scopedLenderIds: [input.lenderId],
          totalLenders: 1,
          asOf: input.asOf,
          recheckVersionId: input.versionId,
        })
        .onConflictDoNothing({ target: [underwritingRuns.applicationId, underwritingRuns.recheckVersionId] })
        .returning();
      if (inserted) return { run: inserted, created: true };
      const [existing] = await db
        .select()
        .from(underwritingRuns)
        .where(and(eq(underwritingRuns.applicationId, input.applicationId), eq(underwritingRuns.recheckVersionId, input.versionId)))
        .limit(1);
      return { run: existing!, created: false };
    },
  };
}
