/** Underwriting runs: progress tracking, feature snapshots, and failure recording (D-004). */
import type { UnderwritingRunKind, UnderwritingRunStatus } from '@lender-match/core';
import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import type { Database } from '../client';
import { underwritingRuns } from '../schema';
import { createRunGuards, OPEN_RUN_STATUSES } from './run-guards';

export type UnderwritingRunRow = typeof underwritingRuns.$inferSelect;

export function createRunRepo(db: Database) {
  return {
    ...createRunGuards(db),

    async create(input: {
      applicationId: string;
      kind?: UnderwritingRunKind;
      scopedLenderIds?: string[] | null;
      totalLenders?: number;
      asOf?: Date;
    }): Promise<UnderwritingRunRow> {
      const [row] = await db
        .insert(underwritingRuns)
        .values({
          applicationId: input.applicationId,
          kind: input.kind ?? 'submit',
          scopedLenderIds: input.scopedLenderIds ?? null,
          totalLenders: input.totalLenders ?? input.scopedLenderIds?.length ?? 0,
          asOf: input.asOf ?? new Date(),
        })
        .returning();
      return row!;
    },

    async get(runId: string): Promise<UnderwritingRunRow | null> {
      const [row] = await db.select().from(underwritingRuns).where(eq(underwritingRuns.id, runId)).limit(1);
      return row ?? null;
    },

    async latestForApplication(applicationId: string): Promise<UnderwritingRunRow | null> {
      const [row] = await db
        .select()
        .from(underwritingRuns)
        .where(eq(underwritingRuns.applicationId, applicationId))
        .orderBy(desc(underwritingRuns.createdAt))
        .limit(1);
      return row ?? null;
    },

    async setHatchetRunId(runId: string, hatchetRunId: string) {
      await db.update(underwritingRuns).set({ hatchetRunId, updatedAt: new Date() }).where(eq(underwritingRuns.id, runId));
    },

    async setStatus(runId: string, status: UnderwritingRunStatus, extra: { error?: string | null; totalLenders?: number } = {}) {
      const now = new Date();
      const terminal = status === 'completed' || status === 'failed' || status === 'cancelled';
      const [existing] = await db
        .select({ startedAt: underwritingRuns.startedAt })
        .from(underwritingRuns)
        .where(eq(underwritingRuns.id, runId));
      await db
        .update(underwritingRuns)
        .set({
          status,
          ...(!existing?.startedAt && status !== 'queued' ? { startedAt: now } : {}),
          ...(terminal ? { finishedAt: now } : {}),
          ...(extra.error !== undefined ? { error: extra.error } : {}),
          ...(extra.totalLenders !== undefined ? { totalLenders: extra.totalLenders } : {}),
          updatedAt: now,
        })
        .where(eq(underwritingRuns.id, runId));
    },

    async saveFeatures(runId: string, features: Record<string, unknown>, asOf: Date, totalLenders?: number) {
      await db
        .update(underwritingRuns)
        .set({
          features,
          asOf,
          ...(totalLenders !== undefined ? { totalLenders } : {}),
          updatedAt: new Date(),
        })
        .where(eq(underwritingRuns.id, runId));
    },

    async incrementCompleted(runId: string, delta: number) {
      await db
        .update(underwritingRuns)
        .set({ completedLenders: sql`${underwritingRuns.completedLenders} + ${delta}`, updatedAt: new Date() })
        .where(eq(underwritingRuns.id, runId));
    },

    async cancelOpenRuns(applicationId: string, exceptRunId?: string) {
      const now = new Date();
      const conds = [
        eq(underwritingRuns.applicationId, applicationId),
        inArray(underwritingRuns.status, [...OPEN_RUN_STATUSES]),
      ];
      if (exceptRunId) conds.push(ne(underwritingRuns.id, exceptRunId));
      await db
        .update(underwritingRuns)
        .set({ status: 'cancelled', finishedAt: now, updatedAt: now })
        .where(and(...conds));
    },
  };
}
export type RunRepo = ReturnType<typeof createRunRepo>;
