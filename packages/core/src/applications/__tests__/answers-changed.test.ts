import { describe, expect, it } from 'vitest';
import { answersChangedSince } from '../answers-changed';

const catalog = [
  { key: 'guarantor.fico', tier: 'core' },
  { key: 'business.start_date', tier: 'core' },
  { key: 'business.years_in_business', tier: 'derived' },
  { key: 'equipment.mileage', tier: 'extended' },
] as const;

describe('answersChangedSince', () => {
  it('reports nothing when the answers are the ones the check used', () => {
    const answers = { 'guarantor.fico': 715, 'business.start_date': '2019-03-01' };
    const snapshot = { ...answers, 'business.years_in_business': 6 };
    expect(answersChangedSince(answers, snapshot, catalog)).toEqual([]);
  });

  it('ignores derived values, which change with the date', () => {
    expect(answersChangedSince({ 'guarantor.fico': 715 }, { 'guarantor.fico': 715, 'business.years_in_business': 5 }, catalog)).toEqual([]);
  });

  it('reports an edited, a newly answered and a cleared answer', () => {
    const changed = answersChangedSince(
      { 'guarantor.fico': 725, 'equipment.mileage': 120000 },
      { 'guarantor.fico': 715, 'business.start_date': '2019-03-01' },
      catalog,
    );
    expect(changed).toEqual(['business.start_date', 'equipment.mileage', 'guarantor.fico']);
  });

  it('treats blank and missing answers as the same, and compares lists by value', () => {
    expect(answersChangedSince({ 'equipment.mileage': '' }, {}, catalog)).toEqual([]);
    expect(answersChangedSince({ 'business.industry': ['a', 'b'] }, { 'business.industry': ['a', 'b'] }, catalog)).toEqual([]);
  });
});
