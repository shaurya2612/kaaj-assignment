/**
 * Every value in an `in` / `not_in` rule must be a valid option for its field (D-044): a US state
 * code, an existing taxonomy code, or one of the field's enum options. Anything else gets a flag.
 * Pure: the caller passes the valid options for each field.
 */
import type { Policy, Rule, RuleFlag } from '@lender-match/core';

/** The valid options for a field, or null when the field takes free values (numbers, dates…). */
export type OptionsOf = (fieldKey: string) => ReadonlySet<string> | null;

export function invalidOptions(rule: Rule, optionsOf: OptionsOf): string[] {
  if ((rule.operator !== 'in' && rule.operator !== 'not_in') || !rule.field) return [];
  const valid = optionsOf(rule.field);
  if (!valid) return [];
  const values = [...rule.value.map(String), ...rule.terms.flatMap((t) => t.codes)];
  return [...new Set(values.filter((v) => !valid.has(v)))];
}

export function optionFlag(invalid: string[], fieldKey: string): RuleFlag {
  const list = invalid.map((v) => `"${v}"`).join(', ');
  return { code: 'invalid_option', message: `${list} ${invalid.length === 1 ? 'is not a valid option' : 'are not valid options'} for ${fieldKey}` };
}

/** The policy with an `invalid_option` flag on every rule that uses a value its field doesn't have. */
export function checkOptions(policy: Policy, optionsOf: OptionsOf): Policy {
  return {
    ...policy,
    rules: policy.rules.map((rule) => {
      const invalid = invalidOptions(rule, optionsOf);
      return invalid.length ? { ...rule, flags: [...rule.flags, optionFlag(invalid, rule.field!)] } : rule;
    }),
  };
}
