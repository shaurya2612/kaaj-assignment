/**
 * Extracted text that isn't a rule (D-014, D-038, D-043): an unmapped requirement waiting for a code
 * or field, or text that isn't a requirement (boilerplate, broker terms, lender process). Only
 * unresolved `unmapped` rows block publishing.
 */
import { sql } from 'drizzle-orm';
import { check, index, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { clauseCategoryEnum, clauseKindEnum, unmappedResolutionEnum } from './enums';
import { policyVersions } from './policy-versions';
import { rules } from './rules';

export const unmappedClauses = pgTable(
  'unmapped_clauses',
  {
    id: uuid().primaryKey().defaultRandom(),
    policyVersionId: uuid()
      .notNull()
      .references(() => policyVersions.id, { onDelete: 'cascade' }),
    position: integer().notNull(),
    sourcePage: integer().notNull(),
    sourceQuote: text().notNull(),
    reason: text().notNull(),
    category: clauseCategoryEnum().notNull().default('unmapped'),
    kind: clauseKindEnum(),
    term: text(),
    /** Codes or fields the model considered and rejected (D-039). */
    candidatesConsidered: jsonb().$type<string[]>().notNull().default([]),
    fairLendingConcern: text(),
    resolution: unmappedResolutionEnum(),
    resolvedRuleId: uuid().references(() => rules.id, { onDelete: 'set null' }),
    resolvedAt: timestamp({ withTimezone: true }),
    /** Why the reviewer resolved it this way, e.g. the reason for dismissing it (D-038). */
    resolutionNote: text(),
  },
  (t) => [
    index().on(t.policyVersionId),
    check('unmapped_resolved_at', sql`(${t.resolution} IS NULL) = (${t.resolvedAt} IS NULL)`),
    // Same pairing as UNMAPPED_KINDS / NOT_REQUIREMENT_KINDS in core.
    check(
      'unmapped_kind_matches_category',
      sql`${t.kind} IS NULL OR ${t.kind} = 'other'
       OR (${t.category} = 'unmapped' AND ${t.kind} IN ('field', 'code'))
       OR (${t.category} = 'not_a_requirement' AND ${t.kind} IN ('broker_terms', 'boilerplate', 'lender_process'))`,
    ),
  ],
);
