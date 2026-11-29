import { describe, expect, it } from 'vitest';
import { parseIsoDate, wholeYearsBetween } from '../dates';

describe('dates', () => {
  it('parses YYYY-MM-DD strings, ISO timestamps, and Date objects', () => {
    expect(parseIsoDate('2021-05-14')).toEqual({ year: 2021, month: 5, day: 14 });
    expect(parseIsoDate('2026-11-29T10:30:00Z')).toEqual({ year: 2026, month: 11, day: 29 });
    expect(parseIsoDate(new Date('2024-02-29T00:00:00Z'))).toEqual({ year: 2024, month: 2, day: 29 });
  });

  it('rejects invalid calendar dates and non-date values', () => {
    expect(parseIsoDate('2025-02-29')).toBeNull();
    expect(parseIsoDate('2025-13-01')).toBeNull();
    expect(parseIsoDate('not-a-date')).toBeNull();
    expect(parseIsoDate(null)).toBeNull();
  });

  it('computes completed whole years cleanly across anniversaries and leap years', () => {
    expect(wholeYearsBetween('2020-11-29', '2026-11-29')).toBe(6);
    expect(wholeYearsBetween('2020-11-30', '2026-11-29')).toBe(5);
    expect(wholeYearsBetween('2020-02-29', '2024-02-28')).toBe(3);
    expect(wholeYearsBetween('2020-02-29', '2024-02-29')).toBe(4);
    expect(wholeYearsBetween('2028-01-01', '2026-11-29')).toBe(0);
  });
});
