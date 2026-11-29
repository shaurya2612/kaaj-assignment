/** Uploaded lender documents and the extraction runs over them. */
import { index, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { createdAt, updatedAt } from './columns';
import { extractionStatusEnum } from './enums';
import { lenders } from './lenders';

export const policyDocuments = pgTable('policy_documents', {
  id: uuid().primaryKey().defaultRandom(),
  /** Null until the lender is identified (from the upload form or by extraction). */
  lenderId: uuid().references(() => lenders.id, { onDelete: 'set null' }),
  filename: text().notNull(),
  /** Same file uploaded twice → same hash, so duplicates are caught. */
  sha256: text().notNull().unique(),
  storagePath: text().notNull(),
  sizeBytes: integer().notNull(),
  pageCount: integer(),
  /** Per-page text, filled in by text extraction. */
  pages: jsonb().$type<{ page: number; text: string }[]>(),
  uploadedAt: createdAt(),
});

export const extractionRuns = pgTable(
  'extraction_runs',
  {
    id: uuid().primaryKey().defaultRandom(),
    documentId: uuid()
      .notNull()
      .references(() => policyDocuments.id, { onDelete: 'cascade' }),
    status: extractionStatusEnum().notNull().default('queued'),
    model: text(),
    promptVersion: text(),
    hatchetRunId: text(),
    /** The model's output before normalization, kept for debugging and evaluation. */
    rawOutput: jsonb(),
    /** The read-back check's verdicts per rule, or why it couldn't run (D-044, D-049). */
    readBack: jsonb().$type<{ verdicts: { index: number; agrees: boolean; reason: string }[] } | { error: string }>(),
    error: text(),
    startedAt: timestamp({ withTimezone: true }),
    finishedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.documentId)],
);
