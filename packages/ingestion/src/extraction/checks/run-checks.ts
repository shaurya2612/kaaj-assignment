/**
 * Runs every code check on an extracted policy (D-007, D-047) and returns it with each problem as a
 * flag on its rule, plus a clause for each passage nothing quotes. Pure and fast: the read-back
 * verification, which calls a model, runs separately (D-044). Checks never change a rule's content.
 */
import type { Policy, RenderVocabulary } from '@lender-match/core';
import { uncoveredClauses, uncoveredText } from './coverage-check';
import { fieldCheck } from './field-check';
import { numberCheck } from './number-check';
import { optionCheck, type OptionsOf } from './option-check';
import { quoteCheck, type PageText } from './quote-check';
import { rangeCheck, type ValidationOf } from './range-check';
import { wordingCheck } from './wording-check';

export type CheckContext = {
  pages: readonly PageText[];
  vocabulary: RenderVocabulary;
  optionsOf: OptionsOf;
  validationOf: ValidationOf;
};

export function runChecks(policy: Policy, ctx: CheckContext): Policy {
  const results = [
    quoteCheck(policy, ctx.pages),
    numberCheck(policy),
    fieldCheck(policy, ctx.vocabulary),
    optionCheck(policy, ctx.optionsOf),
    rangeCheck(policy, ctx.validationOf),
    wordingCheck(policy),
  ];
  return {
    ...policy,
    rules: policy.rules.map((rule, i) => ({ ...rule, flags: [...rule.flags, ...results.flatMap((r) => r[i]!)] })),
    unmapped: [...policy.unmapped, ...uncoveredClauses(uncoveredText(policy, ctx.pages))],
  };
}
