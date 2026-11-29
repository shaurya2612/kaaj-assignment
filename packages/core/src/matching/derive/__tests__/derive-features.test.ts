import { describe, expect, it } from 'vitest';
import { deriveFeatures } from '../derive-features';

const taxonomy = {
  industries: [
    { code: 'transportation', label: 'Transportation', parent: null, synonyms: [], description: null },
    { code: 'trucking', label: 'Trucking', parent: 'transportation', synonyms: [], description: null },
    { code: 'otr_trucking', label: 'OTR Trucking', parent: 'trucking', synonyms: [], description: null },
  ],
  equipmentTypes: [
    {
      code: 'class_8_truck',
      label: 'Class 8 truck',
      parent: null,
      synonyms: [],
      description: null,
      isVehicle: true,
      isTitled: true,
      requiresCdl: true,
    },
    {
      code: 'forklift',
      label: 'Forklift',
      parent: null,
      synonyms: [],
      description: null,
      isVehicle: false,
      isTitled: false,
      requiresCdl: false,
    },
  ],
};

describe('deriveFeatures', () => {
  it('computes business, equipment, ratio, and taxonomy flags as of the run date', () => {
    const out = deriveFeatures(
      {
        'business.start_date': '2020-06-15',
        'business.industry': 'otr_trucking',
        'guarantor.has_bankruptcy': false,
        'equipment.type': 'class_8_truck',
        'equipment.year': 2021,
        'credit.largest_comparable_credit': 90000,
        'loan.amount': 120000,
      },
      '2026-11-29',
      taxonomy,
    );

    expect(out['business.years_in_business']).toBe(6);
    expect(out['business.is_startup']).toBe(false);
    expect(out['business.industry_group']).toBe('transportation');
    expect(out['equipment.age_years']).toBe(5);
    expect(out['credit.comparable_credit_ratio']).toBe(0.75);
    expect(out['equipment.requires_cdl']).toBe(true);
    expect(out['equipment.is_titled']).toBe(true);
    expect(out['guarantor.years_since_bankruptcy']).toBeUndefined();
  });

  it('marks businesses under 2 years as startups and computes bankruptcy age only when discharged', () => {
    const startup = deriveFeatures(
      {
        'business.start_date': '2025-02-01',
        'guarantor.has_bankruptcy': true,
        'guarantor.bankruptcy_discharge_date': '2018-01-01',
      },
      '2026-11-29',
      taxonomy,
    );
    expect(startup['business.years_in_business']).toBe(1);
    expect(startup['business.is_startup']).toBe(true);
    expect(startup['guarantor.years_since_bankruptcy']).toBe(8);

    // Open bankruptcy (yes, but no discharge date) stays missing (D-032).
    const openBk = deriveFeatures(
      { 'guarantor.has_bankruptcy': true, 'guarantor.bankruptcy_discharge_date': null },
      '2026-11-29',
      taxonomy,
    );
    expect(openBk['guarantor.years_since_bankruptcy']).toBeUndefined();
  });

  it('ignores stale years_since_bankruptcy when has_bankruptcy is false', () => {
    const out = deriveFeatures(
      { 'guarantor.has_bankruptcy': false, 'guarantor.years_since_bankruptcy': 10 },
      '2026-11-29',
      taxonomy,
    );
    expect(out['guarantor.years_since_bankruptcy']).toBeUndefined();
  });
});
