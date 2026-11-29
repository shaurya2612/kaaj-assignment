import { renderRule } from '@lender-match/core/browser';
import { describe, expect, it } from 'vitest';
import { buildCatalog } from '../catalog';
import { FIELDS, TAXONOMY } from '../../../test/catalog';

describe('buildCatalog', () => {
  const catalog = buildCatalog(FIELDS, TAXONOMY);

  it('gives the renderer field labels, units and code labels', () => {
    const rule = { operator: 'not_in', field: 'business.industry', value: ['cannabis'], program: null, appliesWhen: null, severity: 'hard' } as never;
    expect(renderRule(rule, catalog.vocab)).toBe('Required: Industry is not Cannabis');
    expect(renderRule({ ...(rule as object), operator: 'min', field: 'loan.amount', value: 50000 } as never, catalog.vocab)).toBe('Required: Loan amount at least $50,000');
  });

  it('lists options from the taxonomy, the states, or the field’s own list', () => {
    expect(catalog.options('business.industry')).toEqual([{ value: 'cannabis', label: 'Cannabis' }, { value: 'dental_practice', label: 'Dental practice' }]);
    expect(catalog.options('business.state')).toContainEqual({ value: 'TX', label: 'TX' });
    expect(catalog.options('loan.amount')).toBeNull();
  });

  it('says "boolean" in words', () => {
    expect(catalog.humanize('the field is boolean')).toBe('the field is yes-or-no');
  });

  it('replaces known field keys in text with their labels and leaves the rest', () => {
    expect(catalog.humanize('guarantor.fico is set but loan.unknown_thing is not')).toBe('“Guarantor credit score” is set but loan.unknown_thing is not');
  });
});
