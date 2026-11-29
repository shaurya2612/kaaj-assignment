/** Persists and reads per-lender match results, keeping latest results and history. */
import { and, desc, eq, sql } from 'drizzle-orm';
import type { Database } from '../client';
import { lenders, matchResults, policyVersions, underwritingRuns } from '../schema';

export type NewMatchResultRow = Omit<typeof matchResults.$inferInsert, 'id' | 'runId' | 'createdAt'>;

export function createMatchResultRepo(db: Database) {
  return {
    /** Bulk upserts per-lender outcomes for a run, safe across workflow retries (D-004). */
    async upsertBatch(runId: string, rows: NewMatchResultRow[]): Promise<void> {
      if (!rows.length) return;
      await db
        .insert(matchResults)
        .values(rows.map((r) => ({ ...r, runId })))
        .onConflictDoUpdate({
          target: [matchResults.runId, matchResults.lenderId],
          set: {
            policyVersionId: sql`excluded.policy_version_id`,
            status: sql`excluded.status`,
            eligible: sql`excluded.eligible`,
            summary: sql`excluded.summary`,
            bestProgramKey: sql`excluded.best_program_key`,
            bestConfirmed: sql`excluded.best_confirmed`,
            pendingProgramKey: sql`excluded.pending_program_key`,
            pendingBetter: sql`excluded.pending_better`,
            fitScore: sql`excluded.fit_score`,
            provisional: sql`excluded.provisional`,
            criteria: sql`excluded.criteria`,
            missingFields: sql`excluded.missing_fields`,
            alsoAsks: sql`excluded.also_asks`,
            alsoNoted: sql`excluded.also_noted`,
            carriedFromVersionId: sql`excluded.carried_from_version_id`,
            error: sql`excluded.error`,
          },
        });
    },

    /** Reads results saved on one run, joined with lender identity. */
    async listByRun(runId: string) {
      return db
        .select({
          result: matchResults,
          lenderName: lenders.name,
          lenderSlug: lenders.slug,
          publishedAt: policyVersions.publishedAt,
        })
        .from(matchResults)
        .innerJoin(lenders, eq(lenders.id, matchResults.lenderId))
        .innerJoin(policyVersions, eq(policyVersions.id, matchResults.policyVersionId))
        .where(eq(matchResults.runId, runId));
    },

    /**
     * Returns the latest result per lender and earlier results, from completed runs only. A cancelled
     * or still-running run's partial results never mix with finished ones (D-086).
     */
    async latestForApplication(applicationId: string) {
      const rows = await db
        .select({
          result: matchResults,
          lenderName: lenders.name,
          lenderSlug: lenders.slug,
          publishedAt: policyVersions.publishedAt,
          runKind: underwritingRuns.kind,
          runAsOf: underwritingRuns.asOf,
          runCreatedAt: underwritingRuns.createdAt,
        })
        .from(matchResults)
        .innerJoin(underwritingRuns, eq(underwritingRuns.id, matchResults.runId))
        .innerJoin(lenders, eq(lenders.id, matchResults.lenderId))
        .innerJoin(policyVersions, eq(policyVersions.id, matchResults.policyVersionId))
        .where(and(eq(underwritingRuns.applicationId, applicationId), eq(underwritingRuns.status, 'completed')))
        .orderBy(desc(underwritingRuns.createdAt), desc(matchResults.createdAt));

      const seen = new Set<string>();
      const latest: typeof rows = [];
      const history: typeof rows = [];
      for (const row of rows) {
        if (seen.has(row.result.lenderId)) history.push(row);
        else {
          seen.add(row.result.lenderId);
          latest.push(row);
        }
      }
      return { latest, history };
    },
  };
}
export type MatchResultRepo = ReturnType<typeof createMatchResultRepo>;
