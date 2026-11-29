import { describe, expect, it } from 'vitest';
import { formatBare, formatNumber, formatValue, joinList } from '../format-value';
import { vocabularyFrom } from '../vocabulary';

describe('formatNumber', () => {
  it('formats by input type and unit', () => {
    expect(formatNumber(350000, { label: '', inputType: 'currency', unit: 'USD' })).toBe('$350,000');
    expect(formatNumber(0.6, { label: '', inputType: 'number', unit: 'ratio' })).toBe('60%');
    expect(formatNumber(1, { label: '', inputType: 'number', unit: 'years' })).toBe('1 year');
    expect(formatNumber(48, { label: '', inputType: 'number', unit: 'months' })).toBe('48 months');
    expect(formatNumber(1234.5, undefined)).toBe('1,234.5');
  });
});

describe('formatBare', () => {
  it('never groups a calendar year, and drops the unit otherwise', () => {
    expect(formatBare(2015, 'equipment.year')).toBe('2015');
    expect(formatBare(10, 'equipment.age_years')).toBe('10');
  });
});

describe('formatValue', () => {
  const vocab = vocabularyFrom({}, { otr_trucking: 'Long-haul (OTR) trucking' });

  it('writes a model year without a thousands separator', () => {
    expect(formatValue(2024, 'equipment.year', vocab)).toBe('2024');
  });

  it('shows code labels, yes/no, and unknown codes as written', () => {
    expect(formatValue('otr_trucking', 'business.industry', vocab)).toBe('Long-haul (OTR) trucking');
    expect(formatValue('PR', 'business.state', vocab)).toBe('PR');
    expect(formatValue(false, null, vocab)).toBe('No');
  });
});

describe('joinList', () => {
  it('joins with commas and a final word', () => {
    expect(joinList(['A', 'B', 'C'], 'or')).toBe('A, B or C');
    expect(joinList(['A'], 'and')).toBe('A');
  });
});
