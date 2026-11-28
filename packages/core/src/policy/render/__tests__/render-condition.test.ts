import { describe, expect, it } from 'vitest';
import { renderCondition } from '../render-condition';
import { vocabularyFrom } from '../vocabulary';

const vocab = vocabularyFrom(
  {
    'credit.paynet': { label: 'PayNet MasterScore', inputType: 'number', unit: null },
    'business.years_in_business': { label: 'Years in business', inputType: 'number', unit: 'years' },
    'business.is_startup': { label: 'Startup', inputType: 'boolean', unit: null },
    'business.industry': { label: 'Industry', inputType: 'select', unit: null },
    'loan.amount': { label: 'Loan amount', inputType: 'currency', unit: 'USD' },
    'business.annual_revenue': { label: 'Annual sales', inputType: 'currency', unit: 'USD' },
  },
  { restaurants: 'Restaurants' },
);

describe('renderCondition', () => {
  it('reads missing and present values (D-028)', () => {
    expect(renderCondition({ '==': [{ var: 'credit.paynet' }, null] }, vocab)).toBe('PayNet MasterScore is missing');
    expect(renderCondition({ '!=': [{ var: 'credit.paynet' }, null] }, vocab)).toBe('PayNet MasterScore is provided');
  });

  it('formats compared values with the field they are compared to', () => {
    expect(renderCondition({ '>=': [{ var: 'business.years_in_business' }, 3] }, vocab)).toBe('Years in business is at least 3 years');
    expect(renderCondition({ '==': [{ var: 'business.is_startup' }, true] }, vocab)).toBe('Startup is Yes');
    expect(renderCondition({ in: [{ var: 'business.industry' }, ['restaurants']] }, vocab)).toBe('Industry is Restaurants');
  });

  it('joins and / or, and negates', () => {
    const both = { and: [{ '==': [{ var: 'credit.paynet' }, null] }, { '>': [{ var: 'loan.amount' }, 100000] }] };
    expect(renderCondition(both, vocab)).toBe('PayNet MasterScore is missing and Loan amount is over $100,000');
    expect(renderCondition({ '!': [{ '==': [{ var: 'business.is_startup' }, true] }] }, vocab)).toBe('not (Startup is Yes)');
  });

  it('reads arithmetic between fields', () => {
    expect(renderCondition({ '<=': [{ var: 'loan.amount' }, { '*': [{ var: 'business.annual_revenue' }, 2] }] }, vocab)).toBe(
      'Loan amount is at most (Annual sales * 2)',
    );
  });
});
