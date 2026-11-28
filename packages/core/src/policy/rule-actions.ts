/**
 * Rules that aren't simple field checks (D-026): JSONLogic expressions, document requirements,
 * pricing adjustments and manual checks. Each needs a hand-written message.
 */
import { z } from 'zod';
import { FieldKey } from '../fields/field-definition';
import { JsonLogic } from '../jsonlogic';
import { RuleCommon } from './rule-parts';

const withMessage = { ...RuleCommon, message: z.string().min(1) };

/** A JSONLogic check for anything the typed checks can't express (D-011). */
export const ExpressionRule = z.object({
  ...withMessage,
  operator: z.literal('expression'),
  field: z.null().default(null),
  value: JsonLogic,
});

/** Documents required when `appliesWhen` holds; never a reject. */
export const RequireDocsRule = z.object({
  ...withMessage,
  operator: z.literal('require_docs'),
  field: z.null().default(null),
  value: z.object({ documents: z.array(z.string().min(1)).min(1) }),
});

/** Percentage points added to the rate; a range when the lender gives one ("+.50% to 1.00%"). */
export const RateAdjustmentRule = z.object({
  ...withMessage,
  operator: z.literal('rate_adjustment'),
  field: z.null().default(null),
  value: z
    .object({ minPct: z.number(), maxPct: z.number() })
    .refine((v) => v.minPct <= v.maxPct, 'minPct must not exceed maxPct'),
});

/** Shown to an underwriter, never evaluated. `field` optionally names what it's about. */
export const ManualRule = z.object({
  ...withMessage,
  operator: z.literal('manual'),
  field: FieldKey.nullable().default(null),
  value: z.null().default(null),
});

export const ACTION_RULES = [ExpressionRule, RequireDocsRule, RateAdjustmentRule, ManualRule] as const;
