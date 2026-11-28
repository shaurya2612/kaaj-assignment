/** Document text the extractor couldn't map to a field and operator (D-014). */
import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { unmappedResolutionEnum } from './enums';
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
    resolution: unmappedResolutionEnum(),
    resolvedRuleId: uuid().references(() => rules.id, { onDelete: 'set null' }),
    resolvedAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    index().on(t.policyVersionId),
    check('unmapped_resolved_at', sql`(${t.resolution} IS NULL) = (${t.resolvedAt} IS NULL)`),
  ],
);
