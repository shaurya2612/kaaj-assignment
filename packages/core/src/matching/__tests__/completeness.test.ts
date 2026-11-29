import { describe, expect, it } from 'vitest';
import type { FieldDefinition } from '../../fields/field-definition';
import { checkCompleteness } from '../completeness';

const field = (overrides: Partial<FieldDefinition> & Pick<FieldDefinition, 'key' | 'label' | 'scope'>): FieldDefinition => ({
  question: `${overrides.label}?`,
  helpText: null,
  inputType: 'text',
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

const catalog = [
  field({ key: 'business.state', label: 'State', scope: 'profile' }),
  field({ key: 'guarantor.fico', label: 'Guarantor credit score', scope: 'profile', inputType: 'number' }),
  field({ key: 'guarantor.has_bankruptcy', label: 'Past bankruptcy', scope: 'profile', inputType: 'boolean' }),
  field({
    key: 'guarantor.bankruptcy_discharge_date',
    label: 'Bankruptcy discharge date',
    scope: 'profile',
    inputType: 'date',
    askWhen: { '==': [{ var: 'guarantor.has_bankruptcy' }, true] },
  }),
  field({ key: 'credit.paynet', label: 'PayNet MasterScore', scope: 'profile', inputType: 'number' }),
  field({ key: 'deal.has_guarantor', label: 'Personal guarantee', scope: 'deal', inputType: 'boolean' }),
  field({ key: 'equipment.year', label: 'Model year', scope: 'deal', inputType: 'number' }),
  field({
    key: 'equipment.mileage',
    label: 'Mileage',
    scope: 'deal',
    tier: 'extended',
    inputType: 'number',
  }),
];

describe('checkCompleteness', () => {
  it('flags missing required core fields and skips optional PayNet, open bankruptcy date, and extended fields', () => {
    const res = checkCompleteness(
      {
        'business.state': 'TX',
        'guarantor.fico': 715,
        'guarantor.has_bankruptcy': true,
        'deal.has_guarantor': true,
      },
      catalog,
      'all',
    );
    expect(res.complete).toBe(false);
    expect(res.missing).toEqual([
      { field: 'equipment.year', label: 'Model year', message: 'Model year is missing. Add it and check again.' },
    ]);
  });

  it('skips guarantor fields when deal.has_guarantor is false on full checks', () => {
    const res = checkCompleteness(
      { 'business.state': 'TX', 'deal.has_guarantor': false, 'equipment.year': 2022 },
      catalog,
      'all',
    );
    expect(res.complete).toBe(true);
    expect(res.missing).toEqual([]);
  });

  it('scopes checks to profile or deal only when requested', () => {
    const profileOnly = checkCompleteness({ 'business.state': 'TX' }, catalog, 'profile');
    expect(profileOnly.missing.map((m) => m.field)).toEqual(['guarantor.fico', 'guarantor.has_bankruptcy']);
  });
});
