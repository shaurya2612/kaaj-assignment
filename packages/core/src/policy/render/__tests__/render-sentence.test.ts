import { describe, expect, it } from 'vitest';
import { Rule, type RuleInput } from '../../rule';
import { ruleSentence } from '../render-sentence';
import { vocabularyFrom } from '../vocabulary';

const vocab = vocabularyFrom(
  {
    'guarantor.fico': { label: 'Guarantor credit score', inputType: 'number', unit: null },
    'credit.paynet': { label: 'PayNet MasterScore', inputType: 'number', unit: null },
    'loan.amount': { label: 'Loan amount', inputType: 'currency', unit: 'USD' },
    'loan.term_months': { label: 'Term', inputType: 'number', unit: 'months' },
    'equipment.year': { label: 'Model year', inputType: 'number', unit: null },
    'business.industry': { label: 'Industry', inputType: 'select', unit: null },
    'guarantor.has_bankruptcy': { label: 'Past bankruptcy', inputType: 'boolean', unit: null },
    'guarantor.owns_home': { label: 'Owns home', inputType: 'boolean', unit: null },
  },
  { cannabis: 'Cannabis', firearms: 'Weapons and firearms' },
);
const say = (r: Record<string, unknown>) => ruleSentence(Rule.parse({ program: null, severity: 'hard', ...r } as RuleInput), vocab);

describe('ruleSentence', () => {
  it('says what a required check needs, with "must"', () => {
    expect(say({ operator: 'min', field: 'guarantor.fico', value: 700 })).toBe('Guarantor credit score must be at least 700.');
    expect(say({ operator: 'between', field: 'loan.amount', value: [10000, 250000] })).toBe('Loan amount must be between $10,000 and $250,000.');
    expect(say({ operator: 'not_in', field: 'business.industry', value: ['cannabis', 'firearms'] })).toBe(
      'Industry can’t be Cannabis or Weapons and firearms.'.replace('’', "'"),
    );
  });

  it('says yes/no checks as required or not allowed, so an inverted rule reads wrong at once', () => {
    expect(say({ operator: 'is_false', field: 'guarantor.has_bankruptcy', value: null })).toBe('Past bankruptcy: not allowed.');
    expect(say({ operator: 'is_true', field: 'guarantor.owns_home', value: null })).toBe('Owns home: required.');
  });

  it('uses "should" for preferred checks and adds the condition at the end', () => {
    expect(say({ operator: 'min', field: 'guarantor.fico', value: 720, severity: 'soft', appliesWhen: { '==': [{ var: 'credit.paynet' }, null] } })).toBe(
      'Guarantor credit score should be at least 720, when PayNet MasterScore is missing.',
    );
  });

  it('introduces a term table, which is shown under the sentence', () => {
    const value = { dims: ['equipment.year'], rows: [{ when: [{ between: [2020, 2026] }], max: 60 }, { when: [{ between: [null, 2009] }], max: null }] };
    expect(say({ operator: 'lookup', field: 'loan.term_months', value })).toBe(
      'Term: the most allowed, by Model year.',
    );
  });

  it('says what the lender will also ask for', () => {
    expect(say({ operator: 'require_docs', field: null, severity: 'doc_requirement', value: { documents: ['Bank statements', 'Tax returns'] }, message: 'Over $250,000' })).toBe(
      'Documents: Bank statements; Tax returns.',
    );
    expect(say({ operator: 'rate_adjustment', field: null, severity: 'pricing', value: { minPct: 1, maxPct: 2 }, message: 'Older equipment' })).toBe('The rate goes up by 1% to 2% (Older equipment).');
    expect(say({ operator: 'manual', field: null, severity: 'manual_check', value: null, message: 'Call for trucking deals.' })).toBe(
      'An underwriter reviews this: Call for trucking deals.',
    );
  });
});
