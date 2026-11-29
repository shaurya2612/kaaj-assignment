/** Registry mapping every check operator to its pure evaluator (D-076). */
import { evalBetween } from './between';
import { evalExpression } from './expression';
import { evalIn } from './in';
import { evalIsFalse } from './is-false';
import { evalIsTrue } from './is-true';
import { evalLookup } from './lookup';
import { evalMax } from './max';
import { evalMin } from './min';
import { evalNotIn } from './not-in';
import type { CheckOperator, OperatorContext, OperatorEvaluator, OperatorOutcome, RuleOf } from './types';

export const OPERATOR_EVALUATORS: { [K in CheckOperator]: OperatorEvaluator<K> } = {
  min: evalMin,
  max: evalMax,
  between: evalBetween,
  in: evalIn,
  not_in: evalNotIn,
  is_true: evalIsTrue,
  is_false: evalIsFalse,
  lookup: evalLookup,
  expression: evalExpression,
};

export type CheckRule = RuleOf<CheckOperator>;

export function evaluateOperator(rule: CheckRule, ctx: OperatorContext): OperatorOutcome {
  const fn = OPERATOR_EVALUATORS[rule.operator] as (r: CheckRule, c: OperatorContext) => OperatorOutcome;
  return fn(rule, ctx);
}
