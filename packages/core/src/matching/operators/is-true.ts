import type { OperatorEvaluator } from './types';

export const evalIsTrue: OperatorEvaluator<'is_true'> = (rule, ctx) => {
  const actual = ctx.features[rule.field];
  return { outcome: actual === true ? 'pass' : 'fail', actual, limit: true, headroom: null };
};
