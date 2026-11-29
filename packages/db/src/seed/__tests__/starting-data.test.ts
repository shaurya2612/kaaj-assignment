import { ancestorsAndSelf, collectVars } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import { loadStartingData, parseStartingData } from '../starting-data';

const field = (key: string, extra: Record<string, unknown> = {}) => ({
  key,
  label: key,
  question: `${key}?`,
  inputType: 'boolean',
  tier: 'core',
  scope: 'profile',
  sources: [{ file: 'stearns_bank.md', quote: 'TIB' }],
  ...extra,
});

describe('loadStartingData', () => {
  it('limits credit scores to their published ranges: FICO 300–850 and PayNet up to 800', () => {
    const validation = (key: string) => loadStartingData().fields.find((f) => f.value.key === key)!.value.validation;
    expect(validation('guarantor.fico')).toMatchObject({ min: 300, max: 850 });
    expect(validation('credit.paynet')).toMatchObject({ min: 0, max: 800 });
  });
});

describe('parseStartingData', () => {
  it('splits sources off and applies schema defaults', () => {
    const data = parseStartingData({
      fields: [field('guarantor.is_us_citizen')],
      industries: [{ code: 'trucking', label: 'Trucking', sources: [] }],
      equipmentTypes: [{ code: 'forklift', label: 'Forklift', sources: [] }],
    });
    expect(data.fields[0]!.sources).toEqual([{ file: 'stearns_bank.md', quote: 'TIB' }]);
    expect(data.fields[0]!.value).not.toHaveProperty('sources');
    expect(data.fields[0]!.value.askWhen).toBeNull();
    expect(data.equipmentTypes[0]!.value).toMatchObject({ parent: null, isVehicle: false, requiresCdl: false });
  });

  it('requires at least one source on every field', () => {
    expect(() =>
      parseStartingData({ fields: [field('loan.amount', { sources: [] })], industries: [], equipmentTypes: [] }),
    ).toThrow(/field-definitions\.json\[0\] \(loan\.amount\) sources/);
  });

  it('names the entry that fails its schema', () => {
    expect(() =>
      parseStartingData({ fields: [field('Loan Amount')], industries: [], equipmentTypes: [] }),
    ).toThrow(/field-definitions\.json\[0\] \(Loan Amount\)/);
  });

  it('reports catalog and taxonomy problems together', () => {
    expect(() =>
      parseStartingData({
        fields: [field('guarantor.bankruptcy_discharge_date', { askWhen: { var: 'guarantor.has_bankruptcy' } })],
        industries: [{ code: 'otr_trucking', label: 'OTR', parent: 'trucking' }],
        equipmentTypes: [],
      }),
    ).toThrow(/unknown field "guarantor\.has_bankruptcy"[\s\S]*industries: "otr_trucking" has unknown parent "trucking"/);
  });
});

describe('loadStartingData (the committed seed data)', () => {
  const data = loadStartingData();
  const fields = new Map(data.fields.map((f) => [f.value.key, f.value]));

  it('parses and passes the catalog and taxonomy checks', () => {
    expect(data.fields.length).toBeGreaterThan(20);
    expect(data.industries.length).toBeGreaterThan(20);
    expect(data.equipmentTypes.length).toBeGreaterThan(20);
  });

  it('seeds only core and derived fields; extended fields come from the PDFs (D-022)', () => {
    expect(new Set([...fields.values()].map((f) => f.tier))).toEqual(new Set(['core', 'derived']));
  });

  it('stores the business start date and derives time in business and startup status (D-024)', () => {
    expect(fields.get('business.start_date')?.tier).toBe('core');
    expect(fields.get('business.years_in_business')?.derivedFrom?.fields).toEqual(['business.start_date']);
    expect(fields.get('business.is_startup')?.derivedFrom?.fields).toEqual(['business.start_date']);
  });

  it('asks for the bankruptcy date only after a yes to "ever filed" (D-032)', () => {
    const date = fields.get('guarantor.bankruptcy_discharge_date');
    expect(collectVars(date?.askWhen)).toEqual(['guarantor.has_bankruptcy']);
  });

  it('gives every asked field at least a question and a scope', () => {
    for (const f of fields.values()) {
      if (f.tier === 'derived') expect(f.scope, f.key).toBeNull();
      else expect(['profile', 'deal'], f.key).toContain(f.scope);
    }
  });

  it('files dump trucks under vocational trucks, so Apex A+ "Vocational Trucks" covers them (D-033)', () => {
    expect(ancestorsAndSelf('dump_truck_tandem', data.equipmentTypes.map((n) => n.value))).toEqual([
      'dump_truck_tandem',
      'dump_truck',
      'vocational_truck',
      'trucks',
    ]);
  });

  it('keeps aesthetics out of healthcare, so eligible-medical lists do not include med spas (D-033)', () => {
    const chain = ancestorsAndSelf('aesthetics', data.industries.map((n) => n.value));
    expect(chain).not.toContain('healthcare');
  });

  it('never uses a synonym for two different codes in one taxonomy', () => {
    for (const list of [data.industries, data.equipmentTypes]) {
      const owner = new Map<string, string>();
      for (const { value } of list) {
        for (const s of value.synonyms) {
          const key = s.toLowerCase();
          expect(owner.get(key) ?? value.code, `"${s}"`).toBe(value.code);
          owner.set(key, value.code);
        }
      }
    }
  });
});
