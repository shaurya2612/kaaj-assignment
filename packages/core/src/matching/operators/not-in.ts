import { checkMembership } from './in';
import type { OperatorEvaluator } from './types';

export const evalNotIn: OperatorEvaluator<'not_in'> = (rule, ctx) => {
  const res = checkMembership(rule.field, rule.value, ctx);
  if (res.outcome === 'unknown') return res;
  return { ...res, outcome: res.outcome === 'pass' ? 'fail' : 'pass' };
};
