import { describe, expect, it } from 'vitest';
import { OPERATOR_SEVERITY, OPERATORS } from '../../../enums';
import { Rule } from '../../../policy/rule';
import { evaluateOperator, OPERATOR_EVALUATORS } from '../registry';

describe('OPERATOR_EVALUATORS', () => {
  it('registers an evaluator for every check operator', () => {
    const checkOps = OPERATORS.filter((op) => !OPERATOR_SEVERITY[op]).sort();
    expect(Object.keys(OPERATOR_EVALUATORS).sort()).toEqual(checkOps);
  });

  it('dispatches a rule to its operator evaluator', () => {
    const rule = Rule.parse({ program: null, operator: 'min', field: 'guarantor.fico', value: 700, severity: 'hard' }) as Extract<Rule, { operator: 'min' }>;
    const res = evaluateOperator(rule, { features: { 'guarantor.fico': 720 }, taxonomy: { industries: [], equipmentTypes: [] }, catalog: new Map() });
    expect(res.outcome).toBe('pass');
    expect(res.headroom).toBeCloseTo(0.2);
  });
});
