/**
 * The flags for one rule after a reviewer edits or adds it (D-050): the code checks run again on the
 * new content. The extraction model's own notes (`model_*`) are kept; earlier check flags and the
 * read-back verdict are dropped, because they described the rule before the edit.
 */
import type { Policy, Rule, RuleFlag } from '@lender-match/core';
import { runChecks, type CheckContext } from './run-checks';

/** `index` is the rule's position in `policy.rules`; pass `policy.rules.length` to check a new rule. */
export function recheckRule(policy: Policy, index: number, rule: Rule, ctx: CheckContext): RuleFlag[] {
  const kept = { ...rule, flags: rule.flags.filter((f) => f.code.startsWith('model_')) };
  const rules = [...policy.rules];
  rules[index] = kept;
  return runChecks({ ...policy, rules, unmapped: [] }, ctx).rules[index]!.flags;
}
