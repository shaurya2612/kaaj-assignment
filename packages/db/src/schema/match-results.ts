/** Persisted per-lender evaluation outcomes for an underwriting run (D-004, D-010). */
import type { CriterionResult, InfoNote, PendingProgram, ProgramRef, UnmappedNote } from '@lender-match/core';
import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, jsonb, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { createdAt } from './columns';
import { matchResultStatusEnum } from './enums';
import { lenders } from './lenders';
import { policyVersions } from './policy-versions';
import { underwritingRuns } from './underwriting-runs';

export const matchResults = pgTable(
  'match_results',
  {
    id: uuid().primaryKey().defaultRandom(),
    runId: uuid()
      .notNull()
      .references(() => underwritingRuns.id, { onDelete: 'cascade' }),
    lenderId: uuid()
      .notNull()
      .references(() => lenders.id, { onDelete: 'cascade' }),
    policyVersionId: uuid()
      .notNull()
      .references(() => policyVersions.id, { onDelete: 'restrict' }),
    status: matchResultStatusEnum().notNull(),
    eligible: boolean().notNull().default(false),
    summary: text().notNull(),
    bestProgramKey: text(),
    bestConfirmed: jsonb().$type<ProgramRef | null>(),
    pendingProgramKey: text(),
    pendingBetter: jsonb().$type<PendingProgram | null>(),
    fitScore: integer().notNull().default(0),
    provisional: boolean().notNull().default(false),
    criteria: jsonb().$type<CriterionResult[]>().notNull().default([]),
    missingFields: jsonb().$type<string[]>().notNull().default([]),
    alsoAsks: jsonb().$type<InfoNote[]>().notNull().default([]),
    alsoNoted: jsonb().$type<UnmappedNote[]>().notNull().default([]),
    /** Previous version when a published policy change carried this result over without re-checking. */
    carriedFromVersionId: uuid().references(() => policyVersions.id, { onDelete: 'set null' }),
    error: text(),
    createdAt: createdAt(),
  },
  (t) => [
    unique('match_results_run_lender_unique').on(t.runId, t.lenderId),
    index('match_results_run_id_idx').on(t.runId),
    index('match_results_lender_version_idx').on(t.lenderId, t.policyVersionId),
    check('match_results_fit_score', sql`${t.fitScore} BETWEEN 0 AND 100`),
    check('match_results_eligible_status', sql`${t.eligible} = (${t.status} = 'eligible')`),
  ],
);
