import { describe, expect, it } from 'vitest';
import type { FieldDefinition } from '../../../fields/field-definition';
import { Rule } from '../../../policy/rule';
import { evalLookup } from '../lookup';

const eqField: FieldDefinition = {
  key: 'equipment.type',
  label: 'Equipment type',
  question: 'Equipment?',
  helpText: null,
  inputType: 'select',
  unit: null,
  optionsSource: 'taxonomy:equipment',
  options: null,
  validation: null,
  tier: 'core',
  scope: 'deal',
  enrichableFrom: [],
  derivedFrom: null,
  askWhen: null,
  createdFromDocumentId: null,
};

const taxonomy = {
  industries: [],
  equipmentTypes: [
    { code: 'construction_equipment', label: 'Construction equipment', parent: null, synonyms: [], description: null, isVehicle: false, isTitled: false, requiresCdl: false },
    { code: 'construction_equipment_heavy', label: 'Construction heavy', parent: 'construction_equipment', synonyms: [], description: null, isVehicle: false, isTitled: false, requiresCdl: false },
    { code: 'construction_equipment_light', label: 'Construction light', parent: 'construction_equipment', synonyms: [], description: null, isVehicle: false, isTitled: false, requiresCdl: false },
  ],
};

const tableRule = Rule.parse({
  program: null,
  operator: 'lookup',
  field: 'loan.term_months',
  severity: 'hard',
  value: {
    dims: ['equipment.type', 'equipment.year'],
    rows: [
      { when: [{ eq: 'construction_equipment_heavy' }, { between: [2022, null] }], max: 60 },
      { when: [{ eq: 'construction_equipment_heavy' }, { between: [2018, 2021] }], max: 48 },
      { when: [{ eq: 'construction_equipment_light' }, { between: [2006, 2014] }], max: null },
      { when: [{ eq: 'construction_equipment_heavy' }, { between: [null, 2005] }], max: null },
    ],
  },
}) as Extract<Rule, { operator: 'lookup' }>;

describe('evalLookup', () => {
  const catalog = new Map([[eqField.key, eqField]]);

  it('passes within max with headroom and fails above max naming the row maximum', () => {
    const pass = evalLookup(tableRule, {
      features: { 'equipment.type': 'construction_equipment_heavy', 'equipment.year': 2021, 'loan.term_months': 36 },
      taxonomy,
      catalog,
    });
    expect(pass).toMatchObject({ outcome: 'pass', actual: 36, limit: 48 });
    expect(pass.headroom).toBeCloseTo(0.25);

    expect(
      evalLookup(tableRule, {
        features: { 'equipment.type': 'construction_equipment_heavy', 'equipment.year': 2021, 'loan.term_months': 60 },
        taxonomy,
        catalog,
      }),
    ).toEqual({ outcome: 'fail', actual: 60, limit: 48, headroom: null });
  });

  it('fails as not offered when matched row has max: null', () => {
    expect(
      evalLookup(tableRule, {
        features: { 'equipment.type': 'construction_equipment_light', 'equipment.year': 2010, 'loan.term_months': 24 },
        taxonomy,
        catalog,
      }),
    ).toEqual({ outcome: 'fail', actual: 24, limit: null, headroom: null, detail: 'not_offered' });
  });

  it('returns unknown when dims are missing, an ancestor taxonomy code is too broad, or no row matches', () => {
    expect(
      evalLookup(tableRule, { features: { 'equipment.type': 'construction_equipment_heavy', 'loan.term_months': 36 }, taxonomy, catalog }),
    ).toMatchObject({ outcome: 'unknown', missingFields: ['equipment.year'] });

    expect(
      evalLookup(tableRule, { features: { 'equipment.type': 'construction_equipment', 'equipment.year': 2023, 'loan.term_months': 36 }, taxonomy, catalog }),
    ).toMatchObject({ outcome: 'unknown', missingFields: ['equipment.type'], detail: 'ancestor_ambiguous' });

    expect(
      evalLookup(tableRule, { features: { 'equipment.type': 'construction_equipment_heavy', 'equipment.year': 2010, 'loan.term_months': 36 }, taxonomy, catalog }),
    ).toMatchObject({ outcome: 'unknown', missingFields: [], detail: 'no_matching_row' });
  });
});
