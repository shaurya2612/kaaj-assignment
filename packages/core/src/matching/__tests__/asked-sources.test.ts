import { describe, expect, it } from 'vitest';
import type { FieldDefinition } from '../../fields/field-definition';
import { askedSourcesFor } from '../asked-sources';

const field = (overrides: Partial<FieldDefinition> & Pick<FieldDefinition, 'key' | 'tier'>): FieldDefinition => ({
  label: overrides.key,
  question: `${overrides.key}?`,
  helpText: null,
  inputType: 'number',
  unit: null,
  optionsSource: null,
  options: null,
  validation: null,
  scope: overrides.tier === 'derived' ? null : 'deal',
  enrichableFrom: [],
  derivedFrom: null,
  askWhen: null,
  createdFromDocumentId: null,
  ...overrides,
});

describe('askedSourcesFor', () => {
  const catalog = new Map<string, FieldDefinition>([
    ['loan.amount', field({ key: 'loan.amount', tier: 'core' })],
    ['credit.largest_comparable_credit', field({ key: 'credit.largest_comparable_credit', tier: 'core', scope: 'profile' })],
    [
      'credit.comparable_credit_ratio',
      field({
        key: 'credit.comparable_credit_ratio',
        tier: 'derived',
        derivedFrom: { fields: ['credit.largest_comparable_credit', 'loan.amount'], description: 'ratio' },
      }),
    ],
  ]);

  it('returns non-derived fields directly and expands derived fields to missing sources', () => {
    expect(askedSourcesFor('loan.amount', catalog)).toEqual(['loan.amount']);
    expect(askedSourcesFor('credit.comparable_credit_ratio', catalog)).toEqual([
      'credit.largest_comparable_credit',
      'loan.amount',
    ]);
    expect(askedSourcesFor('credit.comparable_credit_ratio', catalog, { 'loan.amount': 120000 })).toEqual([
      'credit.largest_comparable_credit',
    ]);
  });
});
