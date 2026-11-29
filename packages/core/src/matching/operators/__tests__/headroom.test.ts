import { describe, expect, it } from 'vitest';
import type { FieldDefinition } from '../../../fields/field-definition';
import { betweenHeadroom, clamp01, maxHeadroom, minHeadroom } from '../headroom';

const fieldWith = (unit: string | null, inputType: FieldDefinition['inputType'] = 'number'): FieldDefinition => ({
  key: 'business.years_in_business',
  label: 'Years',
  question: 'Years?',
  helpText: null,
  inputType,
  unit,
  optionsSource: null,
  options: null,
  validation: null,
  tier: 'derived',
  scope: null,
  enrichableFrom: [],
  derivedFrom: { fields: ['business.start_date'], description: 'years' },
  askWhen: null,
  createdFromDocumentId: null,
});

describe('headroom', () => {
  it('clamps to [0, 1] and uses 100-point scale for FICO and PayNet', () => {
    expect(clamp01(-0.5)).toBe(0);
    expect(clamp01(1.5)).toBe(1);
    expect(minHeadroom(750, 700, 'guarantor.fico')).toBeCloseTo(0.5);
    expect(minHeadroom(900, 700, 'guarantor.fico')).toBe(1);
    expect(minHeadroom(725, 675, 'credit.paynet')).toBeCloseTo(0.5);
  });

  it('uses 5-year scale for years, 1.0 for ratios, and share-of-limit for amounts and ages', () => {
    expect(minHeadroom(6, 3, 'business.years_in_business', fieldWith('years'))).toBeCloseTo(0.6);
    expect(minHeadroom(1.0, 0.7, 'credit.comparable_credit_ratio', fieldWith('ratio'))).toBeCloseTo(0.3);
    expect(maxHeadroom(5, 15, 'equipment.age_years', fieldWith(null))).toBeCloseTo(10 / 15);
    expect(maxHeadroom(120000, 500000, 'loan.amount', fieldWith('USD', 'currency'))).toBeCloseTo(0.76);
  });

  it('uses the tighter side for betweenHeadroom', () => {
    expect(betweenHeadroom(120000, 10000, 500000, 'loan.amount', fieldWith('USD', 'currency'))).toBeCloseTo(0.76);
    expect(betweenHeadroom(15000, 10000, 500000, 'loan.amount', fieldWith('USD', 'currency'))).toBeCloseTo(0.5);
  });
});
