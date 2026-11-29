/** Underwriting runs over a loan application: submit, follow-up re-checks, and policy-update re-checks. */
import { index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { createdAt, updatedAt } from './columns';
import { underwritingRunKindEnum, underwritingRunStatusEnum } from './enums';
import { loanApplications } from './loan-applications';
import { policyVersions } from './policy-versions';

export const underwritingRuns = pgTable(
  'underwriting_runs',
  {
    id: uuid().primaryKey().defaultRandom(),
    applicationId: uuid()
      .notNull()
      .references(() => loanApplications.id, { onDelete: 'cascade' }),
    kind: underwritingRunKindEnum().notNull().default('submit'),
    /** Null checks every published lender; a UUID list scopes follow-up or re-check runs. */
    scopedLenderIds: uuid().array().$type<string[]>(),
    status: underwritingRunStatusEnum().notNull().default('queued'),
    totalLenders: integer().notNull().default(0),
    completedLenders: integer().notNull().default(0),
    asOf: timestamp({ withTimezone: true }).notNull().defaultNow(),
    features: jsonb().$type<Record<string, unknown>>(),
    /** Set on `recheck` runs: the published version being checked. One re-check per application and version (D-086). */
    recheckVersionId: uuid().references(() => policyVersions.id, { onDelete: 'cascade' }),
    hatchetRunId: text(),
    error: text(),
    startedAt: timestamp({ withTimezone: true }),
    finishedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('underwriting_runs_app_created_idx').on(t.applicationId, t.createdAt),
    uniqueIndex('underwriting_runs_app_recheck_version_uq').on(t.applicationId, t.recheckVersionId),
  ],
);
