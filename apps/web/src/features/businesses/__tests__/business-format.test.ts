import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api';
import { applicationStatusLabel, extractFieldErrors, formatAnswer, formatMoney, taxonomyLabel } from '../business-format';

describe('business-format', () => {
  it('extracts per-field validation errors and formats values in plain language', () => {
    const err = new ApiError(422, {
      code: 'validation_failed',
      message: 'invalid',
      fields: [{ path: 'body.answers.guarantor.fico', message: 'must be at least 300' }],
    });
    expect(extractFieldErrors(err)).toEqual({ 'guarantor.fico': 'must be at least 300' });
    expect(formatMoney(120000)).toBe('$120,000');
    expect(applicationStatusLabel('submitted')).toBe('Checked');
    expect(
      taxonomyLabel('construction', 'industry', {
        industries: [{ code: 'construction', label: 'Construction', parentCode: null, description: null }],
        equipmentTypes: [],
      }),
    ).toBe('Construction');
    expect(
      formatAnswer(
        {
          key: 'loan.amount',
          label: 'Amount',
          question: 'Amount?',
          helpText: null,
          inputType: 'currency',
          unit: 'USD',
          optionsSource: null,
          options: null,
          validation: null,
          tier: 'core',
          scope: 'deal',
          enrichableFrom: [],
          derivedFrom: null,
          askWhen: null,
          createdFromDocumentId: null,
        },
        85000,
      ),
    ).toBe('$85,000');
  });
});
