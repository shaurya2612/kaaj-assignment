import { evaluateCondition } from '../condition';
import { missingOutcome } from './missing';
import type { OperatorEvaluator } from './types';

export const evalExpression: OperatorEvaluator<'expression'> = (rule, ctx) => {
  const res = evaluateCondition(rule.value, ctx.features, ctx.taxonomy, ctx.catalog, ctx);
  if (res.status === 'missing') return missingOutcome(rule.whenMissing, res.fields);
  return { outcome: res.value ? 'pass' : 'fail', headroom: null };
};
