/**
 * Words in a quote that suggest a different severity (D-007): "prefer" or "generally" suggests a soft
 * rule, and "case by case" or "call to discuss" an underwriter review. A hard rule quoting them gets a
 * flag. "Not desired" is not here: it is read as hard (D-041) and flagged by its own extraction note.
 */
import type { Policy, Rule, RuleFlag } from '@lender-match/core';

const SOFT = /\b(prefer(?:s|red|ably)?|generally|typically|usually|ideally)\b/i;
const MANUAL = /\b(case[- ]by[- ]case|call to discuss|(?:will|may) be considered|exceptions? (?:considered|may be made|on request)|on an exception basis)\b/i;

export function wordingFlags(rule: Rule): RuleFlag[] {
  const quote = rule.source?.quote ?? '';
  if (rule.severity === 'hard') {
    const soft = quote.match(SOFT)?.[0];
    if (soft) return [{ code: 'wording_soft', message: `The quote says "${soft}", but the rule is hard. Make it soft if a deal can still pass without it.` }];
  }
  if (rule.severity === 'hard' || rule.severity === 'soft') {
    const manual = quote.match(MANUAL)?.[0];
    if (manual) return [{ code: 'wording_manual', message: `The quote says "${manual}"; this may be an underwriter review rather than a pass or fail.` }];
  }
  return [];
}

export const wordingCheck = (policy: Policy): RuleFlag[][] => policy.rules.map(wordingFlags);
