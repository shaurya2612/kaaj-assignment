import { describe, expect, it } from 'vitest';
import { collectVars, nullTestedVars, unknownVars } from '../vars';

// Citizens start-up program: CDL for 5 years if trucking, otherwise 5 years of industry experience
const citizensStartup = {
  if: [
    { '==': [{ var: 'business.industry_group' }, 'trucking'] },
    { '>=': [{ var: 'guarantor.cdl_years' }, 5] },
    { '>=': [{ var: 'guarantor.industry_experience_years' }, 5] },
  ],
};

describe('collectVars', () => {
  it('finds every field an expression reads, once each', () => {
    expect(collectVars(citizensStartup)).toEqual([
      'business.industry_group',
      'guarantor.cdl_years',
      'guarantor.industry_experience_years',
    ]);
    expect(collectVars({ '+': [{ var: 'loan.amount' }, { var: 'loan.amount' }] })).toEqual(['loan.amount']);
  });
});

describe('unknownVars', () => {
  it('reports fields that are not in the catalog', () => {
    const known = new Set(['business.industry_group', 'guarantor.industry_experience_years']);
    expect(unknownVars(citizensStartup, known)).toEqual(['guarantor.cdl_years']);
  });
});

describe('nullTestedVars', () => {
  it('finds fields compared with null on either side: Stearns "If no Paynet"', () => {
    expect(nullTestedVars({ '==': [{ var: 'credit.paynet' }, null] })).toEqual(new Set(['credit.paynet']));
    expect(nullTestedVars({ '!=': [null, { var: 'credit.paynet' }] })).toEqual(new Set(['credit.paynet']));
  });

  it('ignores ordinary comparisons', () => {
    expect(nullTestedVars({ '>=': [{ var: 'guarantor.fico' }, 700] })).toEqual(new Set());
  });
});
