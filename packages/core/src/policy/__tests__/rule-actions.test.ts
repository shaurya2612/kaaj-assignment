import { describe, expect, it } from 'vitest';
import { ExpressionRule, ManualRule, RateAdjustmentRule, RequireDocsRule } from '../rule-actions';

const base = { program: null, severity: 'hard' as const };
// Citizens start-up program: CDL for 5 years if trucking, otherwise 5 years of industry experience
const citizensStartup = {
  ...base,
  operator: 'expression',
  value: {
    if: [
      { '==': [{ var: 'business.industry_group' }, 'trucking'] },
      { '>=': [{ var: 'guarantor.cdl_years' }, 5] },
      { '>=': [{ var: 'guarantor.industry_experience_years' }, 5] },
    ],
  },
  message: 'Needs a Class A CDL for 5 years if trucking, otherwise 5 years of industry experience',
};

describe('rule-actions', () => {
  it('ExpressionRule parses, with field defaulting to null', () => {
    expect(ExpressionRule.parse(citizensStartup).field).toBeNull();
  });

  it('ExpressionRule requires a hand-written message and allowed operators only', () => {
    expect(ExpressionRule.safeParse({ ...citizensStartup, message: undefined }).success).toBe(false);
    expect(ExpressionRule.safeParse({ ...citizensStartup, value: { reduce: [[1], 0] } }).success).toBe(false);
  });

  it('RequireDocsRule needs at least one document: Apex financials over $200K', () => {
    const rule = { ...base, operator: 'require_docs', message: 'Over $200,000 needs financials' };
    expect(RequireDocsRule.safeParse({ ...rule, value: { documents: [] } }).success).toBe(false);
    expect(RequireDocsRule.safeParse({ ...rule, value: { documents: ['3 months bank statements'] } }).success).toBe(true);
  });

  it('RateAdjustmentRule rejects a reversed range: Apex "+.50% to 1.00%"', () => {
    const rule = { ...base, operator: 'rate_adjustment', message: 'Weaker collateral' };
    expect(RateAdjustmentRule.safeParse({ ...rule, value: { minPct: 0.5, maxPct: 1 } }).success).toBe(true);
    expect(RateAdjustmentRule.safeParse({ ...rule, value: { minPct: 1, maxPct: 0.5 } }).success).toBe(false);
  });

  it('ManualRule needs a message: Advantage+ underwriting call', () => {
    expect(ManualRule.safeParse({ ...base, operator: 'manual' }).success).toBe(false);
    expect(ManualRule.safeParse({ ...base, operator: 'manual', message: 'Underwriting call on every application' }).success).toBe(true);
  });
});
