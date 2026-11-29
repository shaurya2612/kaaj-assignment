import { describe, expect, it } from 'vitest';
import { Rule, type RuleInput } from '../../rule';
import { renderRule, ruleParts } from '../render-rule';
import { vocabularyFrom } from '../vocabulary';

const vocab = vocabularyFrom(
  {
    'guarantor.fico': { label: 'Guarantor credit score', inputType: 'number', unit: null },
    'credit.paynet': { label: 'PayNet MasterScore', inputType: 'number', unit: null },
    'loan.amount': { label: 'Loan amount', inputType: 'currency', unit: 'USD' },
    'loan.term_months': { label: 'Term', inputType: 'number', unit: 'months' },
    'equipment.age_years': { label: 'Equipment age', inputType: 'number', unit: 'years' },
    'credit.comparable_credit_ratio': { label: 'Comparable credit ratio', inputType: 'number', unit: 'ratio' },
    'business.industry': { label: 'Industry', inputType: 'select', unit: null },
    'guarantor.has_repossessions': { label: 'Repossessions', inputType: 'boolean', unit: null },
    'equipment.is_private_party': { label: 'Private-party sale', inputType: 'boolean', unit: null },
  },
  { cannabis: 'Cannabis', firearms: 'Weapons and firearms' },
);
const render = (r: Record<string, unknown>, program?: string) =>
  renderRule(Rule.parse({ program: null, severity: 'hard', ...r } as RuleInput), vocab, program);

describe('renderRule', () => {
  it('names the program, the severity and the condition', () => {
    expect(render({ operator: 'min', field: 'guarantor.fico', value: 720, appliesWhen: { '!=': [{ var: 'credit.paynet' }, null] } }, 'Gold')).toBe(
      'Gold — Required: Guarantor credit score at least 720, when PayNet MasterScore is provided',
    );
  });

  it('formats money, ratios and code labels', () => {
    expect(render({ operator: 'max', field: 'loan.amount', value: 350000 })).toBe('Required: Loan amount at most $350,000');
    expect(render({ operator: 'min', field: 'credit.comparable_credit_ratio', value: 0.6 })).toBe('Required: Comparable credit ratio at least 60%');
    expect(render({ operator: 'not_in', field: 'business.industry', value: ['cannabis', 'firearms'] })).toBe(
      'Required: Industry is not Cannabis or Weapons and firearms',
    );
  });

  it('makes an inverted yes/no rule obvious next to its quote (the first Northwind run)', () => {
    expect(render({ operator: 'is_true', field: 'guarantor.has_repossessions', value: null })).toBe('Required: Repossessions must be Yes');
    expect(render({ operator: 'is_false', field: 'guarantor.has_repossessions', value: null })).toBe('Required: Repossessions must be No');
  });

  it('reads a lookup table row by row, including "not offered" rows', () => {
    const value = { dims: ['equipment.age_years'], rows: [{ when: [{ between: [0, 3] }], max: 72 }, { when: [{ between: [13, null] }], max: null }] };
    expect(render({ operator: 'lookup', field: 'loan.term_months', value })).toBe(
      'Required: Term: at most 72 months for Equipment age 0–3 years; not offered for Equipment age 13 years or more',
    );
  });

  it('reads documents, pricing and manual rules', () => {
    expect(
      render({ operator: 'require_docs', field: null, severity: 'doc_requirement', message: 'x', value: { documents: ['Tax returns', 'Bank statements'] }, appliesWhen: { '>': [{ var: 'loan.amount' }, 150000] } }),
    ).toBe('Documents: Tax returns; Bank statements, when Loan amount is over $150,000');
    expect(
      render({ operator: 'rate_adjustment', field: null, severity: 'pricing', message: 'x', value: { minPct: 0.25, maxPct: 0.5 }, appliesWhen: { '==': [{ var: 'equipment.is_private_party' }, true] } }),
    ).toBe('Pricing: rate +0.25% to +0.5%, when Private-party sale is Yes');
    expect(render({ operator: 'manual', field: null, severity: 'manual_check', message: 'Subject to lender discretion', value: null })).toBe(
      'Underwriter review: Subject to lender discretion',
    );
  });

  it('marks soft rules as preferences', () => {
    expect(render({ operator: 'min', field: 'guarantor.fico', value: 700, severity: 'soft' })).toBe('Preferred: Guarantor credit score at least 700');
  });
});

describe('ruleParts', () => {
  it('splits the phrase into strictness, what is checked, and when (D-057)', () => {
    const rule = Rule.parse({ program: null, operator: 'min', field: 'guarantor.fico', value: 700, severity: 'soft', appliesWhen: { '!=': [{ var: 'credit.paynet' }, null] } });
    expect(ruleParts(rule, vocab)).toEqual({ lead: 'Preferred', body: expect.stringContaining('at least 700'), when: expect.stringContaining('is provided') });
    expect(ruleParts({ ...rule, appliesWhen: null }, vocab).when).toBeNull();
  });
});
