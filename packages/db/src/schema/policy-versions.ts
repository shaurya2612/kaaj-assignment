/** Versioned, immutable lender policies (D-010). */
import type { ChecklistItem, LenderFieldImpact } from '@lender-match/core';
import { sql } from 'drizzle-orm';
import { check, integer, jsonb, pgTable, text, timestamp, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { createdAt, updatedAt } from './columns';
import { extractionRuns, policyDocuments } from './documents';
import { policyVersionStatusEnum } from './enums';
import { lenders } from './lenders';

export const policyVersions = pgTable(
  'policy_versions',
  {
    id: uuid().primaryKey().defaultRandom(),
    lenderId: uuid()
      .notNull()
      .references(() => lenders.id, { onDelete: 'cascade' }),
    versionNo: integer().notNull(),
    status: policyVersionStatusEnum().notNull().default('draft'),
    sourceDocumentId: uuid().references(() => policyDocuments.id, { onDelete: 'set null' }),
    extractionRunId: uuid().references(() => extractionRuns.id, { onDelete: 'set null' }),
    changeNote: text(),
    /** Per-field impact summary, computed when the version is published (D-031). */
    fieldImpact: jsonb().$type<LenderFieldImpact>(),
    /** Core-field coverage from extraction, updated as the reviewer resolves it (D-013, D-043). */
    coreChecklist: jsonb().$type<ChecklistItem[]>(),
    publishedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique().on(t.lenderId, t.versionNo),
    // One draft per extraction run, so saving a run's draft twice is harmless (D-049).
    uniqueIndex('policy_versions_one_per_extraction_run').on(t.extractionRunId),
    // At most one published version per lender; also the index for "current policy" lookups.
    uniqueIndex('policy_versions_one_published_per_lender')
      .on(t.lenderId)
      .where(sql`${t.status} = 'published'`),
    check('policy_versions_published_at', sql`(${t.status} = 'draft') = (${t.publishedAt} IS NULL)`),
  ],
);
