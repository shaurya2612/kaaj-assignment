import type { OperatorEvaluator } from './types';

export const evalIsFalse: OperatorEvaluator<'is_false'> = (rule, ctx) => {
  const actual = ctx.features[rule.field];
  return { outcome: actual === false ? 'pass' : 'fail', actual, limit: false, headroom: null };
};
