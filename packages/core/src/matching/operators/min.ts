import { minHeadroom } from './headroom';
import type { OperatorEvaluator } from './types';

export const evalMin: OperatorEvaluator<'min'> = (rule, ctx) => {
  const actual = ctx.features[rule.field];
  if (typeof actual !== 'number' || !Number.isFinite(actual)) {
    return { outcome: 'fail', actual, limit: rule.value, headroom: null };
  }
  const passed = actual >= rule.value;
  return {
    outcome: passed ? 'pass' : 'fail',
    actual,
    limit: rule.value,
    headroom: passed ? minHeadroom(actual, rule.value, rule.field, ctx.catalog.get(rule.field)) : null,
  };
};
