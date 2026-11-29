import { describe, expect, it } from 'vitest';
import { FieldDefinition, type FieldDefinitionInput } from '../../fields/field-definition';
import { checkPolicyAgainstCatalog, type Catalog } from '../check-catalog';
import { Policy, type PolicyInput } from '../policy';

/** A small slice of Stearns' credit box (stearns_bank.md), enough to exercise the schema. */
const stearnsSlice: PolicyInput = {
  lender: { slug: 'stearns-bank', name: 'Stearns Bank' },
  programs: [
    { key: 'tier_1', name: 'Tier 1', rank: 1 },
    { key: 'tier_2', name: 'Tier 2', rank: 2 },
  ],
  rules: [
    {
      program: null,
      operator: 'not_in',
      field: 'business.industry',
      value: ['gaming_gambling', 'oil_gas'],
      severity: 'hard',
      source: { page: 1, quote: 'Gaming/Gambling … Oil & Gas' },
    },
    {
      program: 'tier_1',
      operator: 'min',
      field: 'guarantor.fico',
      value: 725,
      severity: 'hard',
      appliesWhen: { '!=': [{ var: 'credit.paynet' }, null] },
    },
    {
      program: 'tier_1',
      operator: 'min',
      field: 'guarantor.fico',
      value: 735,
      severity: 'hard',
      appliesWhen: { '==': [{ var: 'credit.paynet' }, null] },
      source: { page: 1, quote: 'If no Paynet: FICO 735 720 710' },
    },
  ],
};

describe('checkPolicyAgainstCatalog', () => {
  const field = (f: FieldDefinitionInput) => FieldDefinition.parse(f);
  const catalog: Catalog = {
    fields: [
      field({ key: 'guarantor.fico', label: 'FICO', question: 'Guarantor FICO score?', inputType: 'number', tier: 'core', scope: 'profile' }),
      field({ key: 'credit.paynet', label: 'PayNet', question: 'PayNet MasterScore?', inputType: 'number', tier: 'core', scope: 'profile' }),
      field({
        key: 'business.industry',
        label: 'Industry',
        question: 'What industry is the business in?',
        inputType: 'select',
        optionsSource: 'taxonomy:industry',
        tier: 'core',
        scope: 'profile',
      }),
      field({ key: 'deal.has_guarantor', label: 'Guarantor', question: 'Is there a personal guarantor?', inputType: 'boolean', tier: 'core', scope: 'profile' }),
    ],
    industryCodes: ['gaming_gambling', 'oil_gas', 'construction'],
    equipmentCodes: [],
  };
  const policy = Policy.parse(stearnsSlice);

  it('passes a policy whose fields and codes all exist', () => {
    expect(checkPolicyAgainstCatalog(policy, catalog)).toEqual([]);
  });

  it('reports unknown fields, in rules and in conditions', () => {
    const p = Policy.parse({
      ...stearnsSlice,
      rules: [
        { program: null, operator: 'min', field: 'guarantor.vantage_score', value: 700, severity: 'hard' },
        {
          program: null,
          operator: 'min',
          field: 'guarantor.fico',
          value: 700,
          severity: 'hard',
          appliesWhen: { '==': [{ var: 'business.is_franchise' }, true] },
        },
      ],
    });
    expect(checkPolicyAgainstCatalog(p, catalog)).toEqual([
      { path: 'rules[0].field', message: 'unknown field "guarantor.vantage_score"' },
      { path: 'rules[1].appliesWhen', message: 'reads unknown field "business.is_franchise"' },
    ]);
  });

  it('reports codes that are not in the taxonomy', () => {
    const p = Policy.parse({
      ...stearnsSlice,
      rules: [{ program: null, operator: 'not_in', field: 'business.industry', value: ['oil_gas', 'OTR'], severity: 'hard' }],
    });
    expect(checkPolicyAgainstCatalog(p, catalog)).toEqual([
      { path: 'rules[0].value[1]', message: '"OTR" isn\'t a valid option for "business.industry" (taxonomy:industry)' },
    ]);
  });

  it('reports an operator that does not suit the field type', () => {
    const p = Policy.parse({
      ...stearnsSlice,
      rules: [
        { program: null, operator: 'min', field: 'deal.has_guarantor', value: 1, severity: 'hard' },
        { program: null, operator: 'is_true', field: 'guarantor.fico', severity: 'hard' },
      ],
    });
    expect(checkPolicyAgainstCatalog(p, catalog).map((i) => i.message)).toEqual([
      '"min" needs a number field, but "deal.has_guarantor" is boolean',
      '"is_true" needs a boolean field, but "guarantor.fico" is number',
    ]);
  });
});
