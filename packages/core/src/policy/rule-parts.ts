/** Building blocks shared by every rule: where it came from, review flags, and common properties. */
import { z } from 'zod';
import { REVIEW_STATUSES, SEVERITIES, WHEN_MISSING } from '../enums';
import { JsonLogic } from '../jsonlogic';

/** Where in the lender document a rule or clause came from. */
export const SourceRef = z.object({
  page: z.number().int().min(1),
  quote: z.string().min(1),
});
export type SourceRef = z.infer<typeof SourceRef>;

/** A problem found by automated checks, shown to the reviewer (D-007). */
export const RuleFlag = z.object({
  code: z.string().min(1), // e.g. "quote_not_found", "number_not_in_quote"
  message: z.string().min(1),
});
export type RuleFlag = z.infer<typeof RuleFlag>;

/** The lender's wording behind one or more codes in an `in` / `not_in` rule (D-043). */
export const RuleTerm = z.object({
  term: z.string().min(1),
  codes: z.array(z.string().min(1)).min(1),
  /** The extraction model's confidence in this mapping, 0–100; shown to reviewers, never decisive (D-038). */
  confidence: z.number().int().min(0).max(100).nullable().default(null),
});
export type RuleTerm = z.output<typeof RuleTerm>;

/** Properties every rule has, whatever its operator. */
export const RuleCommon = {
  /** The program's key within the policy, or null for a lender-wide rule. */
  program: z.string().min(1).nullable(),
  appliesWhen: JsonLogic.nullable().default(null),
  /** The outcome when a value the rule needs is missing (D-029). */
  whenMissing: z.enum(WHEN_MISSING).default('unknown'),
  severity: z.enum(SEVERITIES),
  /** A custom message. Typed checks generate theirs from the field label and operator. */
  message: z.string().min(1).nullable().default(null),
  source: SourceRef.nullable().default(null),
  reviewStatus: z.enum(REVIEW_STATUSES).default('pending'),
  /** The extraction model's confidence in the whole rule, 0–100; orders review, never decides (D-038). */
  confidence: z.number().int().min(0).max(100).nullable().default(null),
  /** Lender wording for each code in the value; empty for rules without codes (D-043). */
  terms: z.array(RuleTerm).default([]),
  flags: z.array(RuleFlag).default([]),
};
