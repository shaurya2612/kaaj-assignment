import { describe, expect, it } from 'vitest';
import { FieldDefinition, type FieldDefinitionInput } from '../../fields/field-definition';
import { rankFieldImpact } from '../field-ranking';

describe('rankFieldImpact', () => {
  const field = (f: FieldDefinitionInput) => FieldDefinition.parse(f);
  const catalog = [
    field({ key: 'guarantor.fico', label: 'FICO', question: 'FICO?', inputType: 'number', tier: 'core', scope: 'profile' }),
    field({ key: 'loan.amount', label: 'Amount', question: 'Amount?', inputType: 'currency', tier: 'core', scope: 'deal' }),
    field({ key: 'equipment.year', label: 'Year', question: 'Model year?', inputType: 'number', tier: 'core', scope: 'deal' }),
    field({
      key: 'equipment.age_years',
      label: 'Equipment age',
      question: 'Computed from the model year',
      inputType: 'number',
      tier: 'derived',
      derivedFrom: { fields: ['equipment.year'], description: 'Run year minus model year' },
    }),
    field({ key: 'guarantor.homeowner', label: 'Homeowner', question: 'Own a home?', inputType: 'boolean', tier: 'extended', scope: 'profile' }),
  ];

  it('adds up lenders, credits derived fields to their inputs, and sorts', () => {
    const lenderA = { 'guarantor.fico': { weight: 1, hardRules: 3 }, 'equipment.age_years': { weight: 1, hardRules: 1 } };
    const lenderB = {
      'guarantor.fico': { weight: 1, hardRules: 1 },
      // Uses both the derived age and the year itself: still at most 1 for this lender.
      'equipment.age_years': { weight: 0.5, hardRules: 1 },
      'equipment.year': { weight: 1, hardRules: 1 },
      'guarantor.homeowner': { weight: 0.5, hardRules: 2 },
    };
    const lenderC = { 'loan.amount': { weight: 1, hardRules: 1 } };

    expect(rankFieldImpact([lenderA, lenderB, lenderC], catalog)).toEqual([
      { field: 'guarantor.fico', score: 2, lenders: 2, hardRules: 4, tier: 'core', scope: 'profile' },
      { field: 'equipment.year', score: 2, lenders: 2, hardRules: 3, tier: 'core', scope: 'deal' },
      { field: 'loan.amount', score: 1, lenders: 1, hardRules: 1, tier: 'core', scope: 'deal' },
      { field: 'guarantor.homeowner', score: 0.5, lenders: 1, hardRules: 2, tier: 'extended', scope: 'profile' },
    ]);
  });

  it('keeps fields that are not in the catalog, marked with no tier', () => {
    expect(rankFieldImpact([{ 'credit.mystery': { weight: 1, hardRules: 1 } }], catalog)).toEqual([
      { field: 'credit.mystery', score: 1, lenders: 1, hardRules: 1, tier: null, scope: null },
    ]);
  });
});
