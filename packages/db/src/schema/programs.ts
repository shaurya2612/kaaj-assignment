/** Programs and tiers: a flat, ranked list per policy version (D-020). */
import type { JsonLogic } from '@lender-match/core';
import { sql } from 'drizzle-orm';
import { check, index, integer, jsonb, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { policyVersions } from './policy-versions';

export const programs = pgTable(
  'programs',
  {
    id: uuid().primaryKey().defaultRandom(),
    policyVersionId: uuid()
      .notNull()
      .references(() => policyVersions.id, { onDelete: 'cascade' }),
    /** Stable key within the version (e.g. "tier_1"), matching the portable Policy shape. */
    key: text().notNull(),
    name: text().notNull(),
    rank: integer().notNull(),
    appliesWhen: jsonb().$type<JsonLogic>(),
    description: text(),
    rateNote: text(),
    sourcePage: integer(),
    sourceQuote: text(),
  },
  (t) => [
    index().on(t.policyVersionId),
    unique().on(t.policyVersionId, t.key),
    // Lets rules reference (program, version) together, so a rule can't point at another version's program.
    unique().on(t.id, t.policyVersionId),
    check('programs_rank_positive', sql`${t.rank} >= 1`),
  ],
);
