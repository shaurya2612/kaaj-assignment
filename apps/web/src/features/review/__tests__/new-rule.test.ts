import { describe, expect, it } from 'vitest';
import type { Clause } from '@/lib/api-types';
import { renderRule } from '@lender-match/core/browser';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { amountLabel, checksFor, fieldFromForm, formProblem, newFieldKey, previewOf, ruleFromForm, type NewRuleForm } from '../new-rule';

const clause = { id: 'c1', source: { page: 2, quote: 'No judgments over $25,000.' } } as Clause;
const form = (f: Partial<NewRuleForm> = {}): NewRuleForm => ({
  fieldKey: null,
  newField: { label: 'Largest judgment', question: 'What is the largest open judgment?', inputType: 'currency', group: 'guarantor' },
  check: 'max',
  number: 25000,
  codes: [],
  severity: 'hard',
  program: null,
  reviewerSource: '',
  ...f,
});

describe('checksFor', () => {
  it('offers comparisons that suit the answer', () => {
    expect(checksFor('currency')).toEqual(['min', 'max']);
    expect(checksFor('boolean')).toEqual(['is_true', 'is_false']);
    expect(checksFor('select')).toEqual(['in', 'not_in']);
    expect(checksFor('date')).toEqual([]);
  });
});

describe('newFieldKey', () => {
  it('makes a catalog key from the group and name', () => {
    expect(newFieldKey('business', 'Years licensed (dental)')).toBe('business.years_licensed_dental');
    expect(newFieldKey('loan', '2nd lien %')).toBe('loan.nd_lien');
  });
});

describe('fieldFromForm', () => {
  it('builds an extended field remembering its document (D-012)', () => {
    expect(fieldFromForm(form().newField, 'd1')).toEqual({
      key: 'guarantor.largest_judgment',
      label: 'Largest judgment',
      question: 'What is the largest open judgment?',
      inputType: 'currency',
      unit: 'USD',
      tier: 'extended',
      scope: 'profile',
      createdFromDocumentId: 'd1',
    });
  });
});

describe('ruleFromForm', () => {
  it('has no sentence for a rule the reviewer adds themselves', () => {
    expect(ruleFromForm(form(), null).source).toBeNull();
  });

  it('quotes the sentence it replaces, on the new or chosen field', () => {
    expect(ruleFromForm(form(), clause)).toEqual({ operator: 'max', field: 'guarantor.largest_judgment', value: 25000, severity: 'hard', program: null, source: clause.source });
    expect(ruleFromForm(form({ fieldKey: 'guarantor.has_judgments', check: 'is_false' }), clause)).toMatchObject({ field: 'guarantor.has_judgments', value: null });
    expect(ruleFromForm(form({ fieldKey: 'business.industry', check: 'not_in', codes: ['cannabis'] }), clause).value).toEqual(['cannabis']);
  });
});

describe('formProblem', () => {
  it('asks where a rule without a PDF sentence comes from (D-059)', () => {
    expect(formProblem(form(), FIELDS, true)).toBe('Say where this rule comes from.');
    expect(formProblem(form({ reviewerSource: 'Lender email' }), FIELDS, true)).toBeNull();
  });

  it('asks for what is missing and refuses a question that already exists', () => {
    expect(formProblem(form(), FIELDS)).toBeNull();
    expect(formProblem(form({ newField: { ...form().newField, question: ' ' } }), FIELDS)).toMatch(/short name/);
    expect(formProblem(form({ newField: { ...form().newField, label: 'Loan amount', group: 'loan' } }), FIELDS)).toMatch(/already exists/);
    expect(formProblem(form({ check: null }), FIELDS)).toMatch(/Choose what/);
    expect(formProblem(form({ number: Number.NaN }), FIELDS)).toBe('Enter a number.');
    expect(formProblem(form({ fieldKey: 'business.industry', check: 'in' }), FIELDS)).toMatch(/at least one/);
  });
});

describe('amountLabel', () => {
  it('names the box by the question’s unit', () => {
    expect(amountLabel({ inputType: 'currency', unit: 'USD' })).toBe('Amount ($)');
    expect(amountLabel({ inputType: 'number', unit: 'ratio' })).toBe('Percent');
    expect(amountLabel({ inputType: 'number', unit: 'years' })).toBe('Years');
    expect(amountLabel(undefined)).toBe('Number');
  });
});

describe('previewOf', () => {
  const vocab = buildCatalog(FIELDS, TAXONOMY).vocab;
  it('gives the policy rule as it will be added, on a new or existing question', () => {
    const preview = previewOf(form(), clause, vocab)!;
    expect(renderRule(preview.rule, preview.vocab)).toBe('Required: Largest judgment at most $25,000');
    const existing = previewOf(form({ fieldKey: 'guarantor.fico', check: 'min', number: 700, program: 'est' }), clause, vocab)!;
    expect(renderRule(existing.rule, existing.vocab, 'Established Practice')).toBe('Established Practice — Required: Guarantor credit score at least 700');
  });

  it('waits until the answer is complete', () => {
    expect(previewOf(form({ check: null }), clause, vocab)).toBeNull();
    expect(previewOf(form({ number: Number.NaN }), clause, vocab)).toBeNull();
    expect(previewOf(form({ newField: { ...form().newField, label: ' ' } }), clause, vocab)).toBeNull();
  });
});
