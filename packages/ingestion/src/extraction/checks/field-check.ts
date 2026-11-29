/**
 * Every field a rule reads must exist in the catalog, and its operator must suit the field's type
 * (D-007): `min` on a number, `is_true` on a yes/no, `in` on a select. The model is told the core fields
 * and looks the rest up, so an unknown key is an invented field.
 */
import { fieldsRead, INPUT_VALUE_TYPE, type Policy, type RenderVocabulary, type Rule, type RuleFlag, type ValueType } from '@lender-match/core';

const NEEDS: Partial<Record<Rule['operator'], { types: ValueType[]; label: string }>> = {
  min: { types: ['number'], label: 'a number' },
  max: { types: ['number'], label: 'a number' },
  between: { types: ['number'], label: 'a number' },
  lookup: { types: ['number'], label: 'a number' },
  is_true: { types: ['boolean'], label: 'a yes/no' },
  is_false: { types: ['boolean'], label: 'a yes/no' },
  in: { types: ['code', 'codes'], label: 'a select' },
  not_in: { types: ['code', 'codes'], label: 'a select' },
};

export function fieldFlags(rule: Rule, vocab: RenderVocabulary): RuleFlag[] {
  const read = new Set(fieldsRead(rule));
  if (rule.field) read.add(rule.field);
  const unknown = [...read].filter((key) => !vocab.field(key));
  const flags: RuleFlag[] = unknown.map((key) => ({ code: 'unknown_field', message: `"${key}" isn't a field in the catalog.` }));

  const info = rule.field ? vocab.field(rule.field) : undefined;
  const need = NEEDS[rule.operator];
  if (info && need) {
    const type = INPUT_VALUE_TYPE[info.inputType];
    if (!need.types.includes(type)) {
      flags.push({ code: 'operator_mismatch', message: `"${rule.operator}" needs ${need.label} field, but ${rule.field} is ${type}.` });
    }
  }
  return flags;
}

export const fieldCheck = (policy: Policy, vocab: RenderVocabulary): RuleFlag[][] => policy.rules.map((r) => fieldFlags(r, vocab));
