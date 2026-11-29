/**
 * Sanity checks on thresholds (D-007): each value must be within its field's valid range (a FICO
 * between 300 and 850) and whole when the field is. Limits come from the field definitions, not from
 * here. Rules that contradict each other are found by `contradictionFlags` (D-097).
 */
import type { FieldValidation, Policy, Rule, RuleFlag } from '@lender-match/core';

/** A field's limits, or null when it has none. */
export type ValidationOf = (fieldKey: string) => FieldValidation | null | undefined;

const thresholds = (rule: Rule): number[] =>
  rule.operator === 'min' || rule.operator === 'max' ? [rule.value] : rule.operator === 'between' ? rule.value : [];

export function valueFlags(rule: Rule, validationOf: ValidationOf): RuleFlag[] {
  const limits = rule.field ? validationOf(rule.field) : null;
  if (!limits) return [];
  const flags: RuleFlag[] = [];
  for (const v of thresholds(rule)) {
    const low = limits.min ?? -Infinity;
    const high = limits.max ?? Infinity;
    if (v < low || v > high) {
      const range = `${limits.min ?? 'any'} to ${limits.max ?? 'any'}`;
      flags.push({ code: 'out_of_range', message: `${v} is outside the valid range for ${rule.field} (${range}).` });
    }
    if (limits.integer && !Number.isInteger(v)) flags.push({ code: 'not_whole_number', message: `${v} should be a whole number for ${rule.field}.` });
  }
  return flags;
}

export const rangeCheck = (policy: Policy, validationOf: ValidationOf): RuleFlag[][] =>
  policy.rules.map((rule) => valueFlags(rule, validationOf));
