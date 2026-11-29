import { describe, expect, it } from 'vitest';
import type { FieldDefinition } from '../../fields/field-definition';
import { evaluateCondition, matchTaxonomyCode } from '../condition';

const taxonomy = {
  industries: [
    { code: 'transportation', label: 'Transportation', parent: null, synonyms: [], description: null },
    { code: 'trucking', label: 'Trucking', parent: 'transportation', synonyms: [], description: null },
    { code: 'otr_trucking', label: 'OTR Trucking', parent: 'trucking', synonyms: [], description: null },
    { code: 'healthcare', label: 'Healthcare', parent: null, synonyms: [], description: null },
    { code: 'dental_practice', label: 'Dental practice', parent: 'healthcare', synonyms: [], description: null },
  ],
  equipmentTypes: [],
};

const catalog = new Map<string, FieldDefinition>([
  [
    'business.industry',
    {
      key: 'business.industry',
      label: 'Industry',
      question: 'Industry?',
      helpText: null,
      inputType: 'select',
      unit: null,
      optionsSource: 'taxonomy:industry',
      options: null,
      validation: null,
      tier: 'core',
      scope: 'profile',
      enrichableFrom: [],
      derivedFrom: null,
      askWhen: null,
      createdFromDocumentId: null,
    },
  ],
]);

describe('matchTaxonomyCode', () => {
  it('matches exact and child codes, rejects unrelated, and marks ancestors ambiguous', () => {
    expect(matchTaxonomyCode('otr_trucking', ['trucking'], taxonomy.industries)).toBe('match');
    expect(matchTaxonomyCode('dental_practice', ['healthcare'], taxonomy.industries)).toBe('match');
    expect(matchTaxonomyCode('healthcare', ['trucking'], taxonomy.industries)).toBe('no_match');
    expect(matchTaxonomyCode('trucking', ['otr_trucking'], taxonomy.industries)).toBe('ambiguous');
  });
});

describe('evaluateCondition', () => {
  it('supports taxonomy hierarchy inside in and == checks', () => {
    expect(
      evaluateCondition({ in: [{ var: 'business.industry' }, ['trucking']] }, { 'business.industry': 'otr_trucking' }, taxonomy, catalog),
    ).toEqual({ status: 'ok', value: true });

    expect(
      evaluateCondition({ '==': [{ var: 'business.industry' }, 'healthcare'] }, { 'business.industry': 'dental_practice' }, taxonomy, catalog),
    ).toEqual({ status: 'ok', value: true });

    expect(
      evaluateCondition({ in: [{ var: 'business.industry' }, ['otr_trucking']] }, { 'business.industry': 'trucking' }, taxonomy, catalog),
    ).toEqual({ status: 'missing', fields: ['business.industry'] });
  });

  it('short-circuits and / or without failing on unused missing branches', () => {
    const orExpr = {
      or: [
        { '>=': [{ var: 'credit.largest_comparable_credit' }, { var: 'loan.amount' }] },
        { '>=': [{ var: 'credit.recent_contract_count' }, 3] },
      ],
    };
    expect(
      evaluateCondition(orExpr, { 'credit.largest_comparable_credit': 150000, 'loan.amount': 120000 }, taxonomy, catalog),
    ).toEqual({ status: 'ok', value: true });

    expect(
      evaluateCondition(orExpr, { 'credit.largest_comparable_credit': 50000, 'loan.amount': 120000 }, taxonomy, catalog),
    ).toEqual({ status: 'missing', fields: ['credit.recent_contract_count'] });
  });

  it('preserves deliberate null tests via fallback', () => {
    expect(evaluateCondition({ '==': [{ var: 'credit.paynet' }, null] }, {}, taxonomy, catalog)).toEqual({
      status: 'ok',
      value: true,
    });
  });
});
