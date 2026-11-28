import { describe, expect, it } from 'vitest';
import { FieldDefinition, fieldGroup } from '../field-definition';

describe('FieldDefinition', () => {
  it('parses a core field with an ask_when condition (D-025)', () => {
    const result = FieldDefinition.safeParse({
      key: 'equipment.mileage',
      label: 'Mileage',
      question: 'What is the current mileage?',
      inputType: 'number',
      unit: 'miles',
      tier: 'core',
      scope: 'deal',
      askWhen: { '==': [{ var: 'equipment.is_vehicle' }, true] },
    });
    expect(result.success).toBe(true);
  });

  it('requires derivedFrom for derived fields, and forbids it otherwise', () => {
    const derived = {
      key: 'business.years_in_business',
      label: 'Years in business',
      question: 'Computed from the business start date',
      inputType: 'number' as const,
      tier: 'derived' as const,
    };
    expect(FieldDefinition.safeParse(derived).success).toBe(false);
    expect(
      FieldDefinition.safeParse({
        ...derived,
        derivedFrom: { fields: ['business.start_date'], description: 'Whole years from start date to the run date' },
      }).success,
    ).toBe(true);
  });

  it('requires a scope for asked fields and none for derived ones (D-030)', () => {
    const asked = { key: 'guarantor.fico', label: 'FICO', question: 'FICO?', inputType: 'number' as const, tier: 'core' as const };
    expect(FieldDefinition.safeParse(asked).error?.issues[0]?.message).toBe(
      'asked fields need a scope (profile or deal); derived fields have none',
    );
    expect(
      FieldDefinition.safeParse({ ...asked, scope: 'profile', enrichableFrom: ['credit_bureau'] }).data
        ?.enrichableFrom,
    ).toEqual(['credit_bureau']);
  });

  it('requires an options source for select fields', () => {
    const result = FieldDefinition.safeParse({
      key: 'business.state',
      label: 'State',
      question: 'Which state is the business in?',
      inputType: 'select',
      tier: 'core',
      scope: 'profile',
    });
    expect(result.error?.issues[0]?.message).toBe('select fields need an optionsSource');
  });

  it('rejects keys outside the known groups', () => {
    expect(
      FieldDefinition.safeParse({ key: 'owner.fico', label: 'x', question: 'x', inputType: 'number', tier: 'core', scope: 'profile' })
        .success,
    ).toBe(false);
    expect(fieldGroup('guarantor.fico')).toBe('guarantor');
  });
});
