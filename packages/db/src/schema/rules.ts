/** Policy rules (D-009, D-026, D-029, D-043). */
import type { JsonLogic, Rule, RuleFlag, RuleTerm } from '@lender-match/core';
import { sql } from 'drizzle-orm';
import { check, foreignKey, index, integer, jsonb, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { createdAt, updatedAt } from './columns';
import { operatorEnum, reviewStatusEnum, severityEnum, whenMissingEnum } from './enums';
import { fieldDefinitions } from './fields';
import { policyVersions } from './policy-versions';
import { programs } from './programs';

export const rules = pgTable(
  'rules',
  {
    id: uuid().primaryKey().defaultRandom(),
    policyVersionId: uuid()
      .notNull()
      .references(() => policyVersions.id, { onDelete: 'cascade' }),
    /** Null means the rule applies to every program of the lender. */
    programId: uuid(),
    /** Display order within the version. */
    position: integer().notNull(),
    field: text().references(() => fieldDefinitions.key, { onDelete: 'restrict', onUpdate: 'cascade' }),
    operator: operatorEnum().notNull(),
    value: jsonb(),
    appliesWhen: jsonb().$type<JsonLogic>(),
    whenMissing: whenMissingEnum().notNull().default('unknown'),
    severity: severityEnum().notNull(),
    message: text(),
    sourcePage: integer(),
    sourceQuote: text(),
    reviewStatus: reviewStatusEnum().notNull().default('pending'),
    flags: jsonb().$type<RuleFlag[]>().notNull().default([]),
    /** The extraction model's confidence, 0–100 (D-038, D-043). */
    confidence: integer(),
    /** Lender wording behind each code in the value (D-043). */
    terms: jsonb().$type<RuleTerm[]>().notNull().default([]),
    /** The rule as read from the policy, saved on the reviewer's first change so it can be shown and put back (D-054). */
    originalRule: jsonb().$type<Rule>(),
    /** For a rule a reviewer added without a sentence from the PDF: where it comes from, in their words (D-059). */
    reviewerSource: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index().on(t.policyVersionId),
    foreignKey({
      columns: [t.programId, t.policyVersionId],
      foreignColumns: [programs.id, programs.policyVersionId],
    }).onDelete('cascade'),
    check('rules_confidence', sql`${t.confidence} BETWEEN 0 AND 100`),
    // Same pairing as OPERATOR_SEVERITY in core.
    check(
      'rules_operator_severity',
      sql`(${t.operator} = 'require_docs') = (${t.severity} = 'doc_requirement')
      AND (${t.operator} = 'rate_adjustment') = (${t.severity} = 'pricing')
      AND (${t.operator} = 'manual') = (${t.severity} = 'manual_check')`,
    ),
    // Typed checks read one field; expressions, documents and pricing don't; manual checks may.
    check(
      'rules_field_presence',
      sql`CASE
        WHEN ${t.operator} IN ('expression', 'require_docs', 'rate_adjustment') THEN ${t.field} IS NULL
        WHEN ${t.operator} = 'manual' THEN TRUE
        ELSE ${t.field} IS NOT NULL
      END`,
    ),
  ],
);
