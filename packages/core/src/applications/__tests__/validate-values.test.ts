import { describe, expect, it } from 'vitest';
import type { FieldDefinition } from '../../fields/field-definition';
import { validateFieldValues } from '../validate-values';

const field = (
  overrides: Partial<FieldDefinition> & Pick<FieldDefinition, 'key' | 'label' | 'inputType' | 'scope'>,
): FieldDefinition => ({
  question: `${overrides.label}?`,
  helpText: null,
  unit: null,
  optionsSource: null,
  options: null,
  validation: null,
  tier: 'core',
  enrichableFrom: [],
  derivedFrom: null,
  askWhen: null,
  createdFromDocumentId: null,
  ...overrides,
});

const fields: FieldDefinition[] = [
  field({ key: 'business.state', label: 'State', inputType: 'select', optionsSource: 'us_states', scope: 'profile' }),
  field({ key: 'business.industry', label: 'Industry', inputType: 'select', optionsSource: 'taxonomy:industry', scope: 'profile' }),
  field({ key: 'business.start_date', label: 'Start date', inputType: 'date', scope: 'profile' }),
  field({
    key: 'guarantor.fico',
    label: 'FICO',
    inputType: 'number',
    validation: { min: 300, max: 850, integer: true },
    scope: 'profile',
  }),
  field({ key: 'credit.paynet', label: 'PayNet', inputType: 'number', validation: { min: 0, integer: true }, scope: 'profile' }),
  field({
    key: 'business.years_in_business',
    label: 'Years in business',
    inputType: 'number',
    tier: 'derived',
    scope: null,
    derivedFrom: { fields: ['business.start_date'], description: 'years' },
  }),
  field({ key: 'loan.amount', label: 'Amount', inputType: 'currency', validation: { min: 1 }, scope: 'deal' }),
  field({ key: 'equipment.type', label: 'Equipment', inputType: 'select', optionsSource: 'taxonomy:equipment', scope: 'deal' }),
  field({ key: 'equipment.is_private_party', label: 'Private party', inputType: 'boolean', scope: 'deal' }),
];

const taxonomy = {
  industries: [{ code: 'construction', label: 'Construction', parentCode: null, description: null }],
  equipmentTypes: [
    { code: 'excavators', label: 'Excavators', parentCode: null, description: null, isVehicle: false, isTitled: false, requiresCdl: false },
  ],
};

describe('validateFieldValues', () => {
  it('accepts valid values and records null entries to clear', () => {
    const res = validateFieldValues(
      {
        'business.state': 'TX',
        'business.industry': 'construction',
        'business.start_date': '2020-02-29',
        'guarantor.fico': 720,
        'credit.paynet': null,
      },
      { fields, taxonomy, scope: 'profile' },
    );

    expect(res.problems).toEqual([]);
    expect(res.set).toEqual({
      'business.state': 'TX',
      'business.industry': 'construction',
      'business.start_date': '2020-02-29',
      'guarantor.fico': 720,
    });
    expect(res.clear).toEqual(['credit.paynet']);
  });

  it('rejects out-of-range numbers, bad dates, invalid options, wrong scope, and derived fields', () => {
    const res = validateFieldValues(
      {
        'business.state': 'XX',
        'business.start_date': '2021-02-29',
        'guarantor.fico': 250,
        'business.years_in_business': 5,
        'loan.amount': 50000,
        'missing.field': 1,
      },
      { fields, taxonomy, scope: 'profile' },
    );

    expect(res.problems).toEqual([
      { path: 'body.answers.business.state', message: 'Choose one of the options.' },
      { path: 'body.answers.business.start_date', message: 'Enter a full date: day, month and year.' },
      { path: 'body.answers.guarantor.fico', message: 'Enter a number from 300 to 850.' },
      { path: 'body.answers.business.years_in_business', message: 'derived fields are computed automatically' },
      { path: 'body.answers.loan.amount', message: 'expected a profile field, got deal' },
      { path: 'body.answers.missing.field', message: 'unknown or inactive field "missing.field"' },
    ]);
  });
});
