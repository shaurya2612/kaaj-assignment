/**
 * Repairs a yes/no rule the model wrote as a list (D-064): "no sale-leasebacks" as `not_in [1]` on a
 * yes/no field, with lender wording that maps to no code. The list holds only yes or no, so the rule
 * is rewritten as `is_true` or `is_false`, which is what it means. Any other rule is left alone.
 */
type ModelRule = Record<string, unknown>;

const YES = new Set<unknown>([1, true, 'true', 'yes']);
const NO = new Set<unknown>([0, false, 'false', 'no']);

export function booleanListRule(rule: ModelRule): ModelRule {
  const { operator, value, terms } = rule;
  if ((operator !== 'in' && operator !== 'not_in') || !Array.isArray(value) || value.length !== 1) return rule;
  const codes = Array.isArray(terms) ? terms.flatMap((t: { codes?: unknown[] }) => t.codes ?? []) : [];
  if (codes.length) return rule;
  const yes = YES.has(value[0]);
  if (!yes && !NO.has(value[0])) return rule;
  // "in [yes]" and "not in [no]" both mean the answer must be yes.
  const mustBeYes = yes === (operator === 'in');
  const { value: _v, terms: _t, ...rest } = rule;
  return { ...rest, operator: mustBeYes ? 'is_true' : 'is_false' };
}
