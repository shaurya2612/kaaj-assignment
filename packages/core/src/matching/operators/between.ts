import { betweenHeadroom } from './headroom';
import type { OperatorEvaluator } from './types';

export const evalBetween: OperatorEvaluator<'between'> = (rule, ctx) => {
  const actual = ctx.features[rule.field];
  const [lo, hi] = rule.value;
  if (typeof actual !== 'number' || !Number.isFinite(actual)) {
    return { outcome: 'fail', actual, limit: rule.value, headroom: null };
  }
  const passed = actual >= lo && actual <= hi;
  return {
    outcome: passed ? 'pass' : 'fail',
    actual,
    limit: rule.value,
    headroom: passed ? betweenHeadroom(actual, lo, hi, rule.field, ctx.catalog.get(rule.field)) : null,
  };
};
