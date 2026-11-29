import { describe, expect, it } from 'vitest';
import { Rule } from '../../../policy/rule';
import { evalExpression } from '../expression';

const compDebt = Rule.parse({
  program: null,
  operator: 'expression',
  severity: 'hard',
  message: 'Comparable credit requirement met',
  value: {
    or: [
      { '>=': [{ var: 'credit.largest_comparable_credit' }, { var: 'loan.amount' }] },
      { '>=': [{ var: 'credit.recent_contract_count' }, 3] },
    ],
  },
}) as Extract<Rule, { operator: 'expression' }>;

describe('evalExpression', () => {
  const empty = { industries: [], equipmentTypes: [] };
  const catalog = new Map();

  it('passes on any satisfied branch, fails when all fail, and returns unknown when needed values are missing', () => {
    expect(evalExpression(compDebt, { features: { 'credit.largest_comparable_credit': 150000, 'loan.amount': 120000 }, taxonomy: empty, catalog })).toEqual({
      outcome: 'pass',
      headroom: null,
    });
    expect(evalExpression(compDebt, { features: { 'credit.largest_comparable_credit': 50000, 'loan.amount': 120000, 'credit.recent_contract_count': 4 }, taxonomy: empty, catalog })).toEqual({
      outcome: 'pass',
      headroom: null,
    });
    expect(evalExpression(compDebt, { features: { 'credit.largest_comparable_credit': 50000, 'loan.amount': 120000, 'credit.recent_contract_count': 1 }, taxonomy: empty, catalog })).toEqual({
      outcome: 'fail',
      headroom: null,
    });
    expect(evalExpression(compDebt, { features: { 'credit.largest_comparable_credit': 50000, 'loan.amount': 120000 }, taxonomy: empty, catalog })).toEqual({
      outcome: 'unknown',
      headroom: null,
      missingFields: ['credit.recent_contract_count'],
      detail: undefined,
    });
  });
});
