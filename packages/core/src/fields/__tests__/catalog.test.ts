import { describe, expect, it } from 'vitest';
import type { JsonLogic } from '../../jsonlogic';
import { checkFieldCatalog } from '../catalog';

const asked = (key: string, askWhen: JsonLogic | null = null) =>
  ({ key, tier: 'core', derivedFrom: null, askWhen }) as const;
const derived = (key: string, fields: string[]) =>
  ({ key, tier: 'derived', derivedFrom: { fields, description: 'x' }, askWhen: null }) as const;

describe('checkFieldCatalog', () => {
  it('accepts a consistent catalog', () => {
    expect(
      checkFieldCatalog([
        asked('business.start_date'),
        derived('business.years_in_business', ['business.start_date']),
        asked('guarantor.has_bankruptcy'),
        asked('guarantor.bankruptcy_discharge_date', { '==': [{ var: 'guarantor.has_bankruptcy' }, true] }),
      ]),
    ).toEqual([]);
  });

  it('reports duplicate keys', () => {
    expect(checkFieldCatalog([asked('loan.amount'), asked('loan.amount')])).toEqual([
      'duplicate field "loan.amount"',
    ]);
  });

  it('reports derived fields built from unknown fields or from themselves', () => {
    expect(
      checkFieldCatalog([
        derived('equipment.age_years', ['equipment.year']),
        derived('credit.comparable_credit_ratio', ['credit.comparable_credit_ratio']),
      ]),
    ).toEqual([
      '"equipment.age_years" is derived from unknown field "equipment.year"',
      '"credit.comparable_credit_ratio" is derived from itself',
    ]);
  });

  it('reports ask_when conditions that read unknown fields or the field itself', () => {
    expect(
      checkFieldCatalog([
        asked('equipment.mileage', { in: [{ var: 'equipment.type' }, ['class_8_truck']] }),
        asked('guarantor.fico', { '>': [{ var: 'guarantor.fico' }, 0] }),
      ]),
    ).toEqual([
      '"equipment.mileage" has an ask_when that reads unknown field "equipment.type"',
      '"guarantor.fico" has an ask_when that reads itself',
    ]);
  });
});
