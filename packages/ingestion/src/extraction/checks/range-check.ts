/**
 * Sanity checks on thresholds (D-007): each value must be within its field's valid range (a FICO
 * between 300 and 850) and whole when the field is, and a minimum must not exceed a maximum on the
 * same field that applies to the same deals. Limits come from the field definitions, not from here.
 */
import { stableJson, type FieldValidation, type Policy, type Rule, type RuleFlag } from '@lender-match/core';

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

/** Two rules apply to the same deals when their programs overlap (lender-wide counts for all) and their conditions are equal. */
const sameDeals = (a: Rule, b: Rule) =>
  (a.program === b.program || a.program === null || b.program === null) && stableJson(a.appliesWhen) === stableJson(b.appliesWhen);

/** A `min` above a `max` on the same field and deals: no deal could pass both. */
export function conflictFlags(rule: Rule, rules: readonly Rule[]): RuleFlag[] {
  if (rule.operator !== 'min' || !rule.field || rule.severity !== 'hard') return [];
  const min = rule.value;
  const clash = rules.find((o) => o.operator === 'max' && o.severity === 'hard' && o.field === rule.field && o.value < min && sameDeals(rule, o));
  if (!clash || clash.operator !== 'max') return [];
  return [{ code: 'min_above_max', message: `The minimum ${min} is above the maximum ${clash.value} for ${rule.field}; no deal could pass both.` }];
}

export const rangeCheck = (policy: Policy, validationOf: ValidationOf): RuleFlag[][] =>
  policy.rules.map((rule) => [...valueFlags(rule, validationOf), ...conflictFlags(rule, policy.rules)]);
