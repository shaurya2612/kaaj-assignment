/**
 * Runs every code check on an extracted policy (D-007, D-047) and returns it with each problem as a
 * flag on its rule, plus a clause for each passage nothing quotes. Pure and fast: the read-back
 * verification, which calls a model, runs separately (D-044). Checks never change a rule's content.
 */
import { contradictionFlags, renderRule, type Policy, type RenderVocabulary } from '@lender-match/core';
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

/** "Tier 1 — Required: Guarantor credit score at least 720", for naming the other rule in a clash. */
export function describeRule(policy: Pick<Policy, 'rules' | 'programs'>, index: number, vocab: RenderVocabulary): string {
  const rule = policy.rules[index]!;
  return renderRule(rule, vocab, policy.programs.find((p) => p.key === rule.program)?.name ?? null);
}

export function runChecks(policy: Policy, ctx: CheckContext): Policy {
  const results = [
    quoteCheck(policy, ctx.pages),
    numberCheck(policy),
    fieldCheck(policy, ctx.vocabulary),
    optionCheck(policy, ctx.optionsOf),
    rangeCheck(policy, ctx.validationOf),
    wordingCheck(policy),
    contradictionFlags(policy, (i) => describeRule(policy, i, ctx.vocabulary)),
  ];
  return {
    ...policy,
    rules: policy.rules.map((rule, i) => ({ ...rule, flags: [...rule.flags, ...results.flatMap((r) => r[i]!)] })),
    unmapped: [...policy.unmapped, ...uncoveredClauses(uncoveredText(policy, ctx.pages))],
  };
}
