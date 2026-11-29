/** Pure calendar-date helpers for deriving years in business, equipment age, and bankruptcy age. */

export type CalendarDate = { year: number; month: number; day: number };

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/;

/** Parses a `YYYY-MM-DD` / ISO string or `Date` into UTC calendar parts, or null if invalid. */
export function parseIsoDate(value: unknown): CalendarDate | null {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return { year: value.getUTCFullYear(), month: value.getUTCMonth() + 1, day: value.getUTCDate() };
  }
  if (typeof value !== 'string') return null;
  const match = ISO_DATE.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() + 1 !== month || check.getUTCDate() !== day) {
    return null;
  }
  return { year, month, day };
}

/** Whole completed calendar years between `start` and `asOf`, clamped to at least 0. */
export function wholeYearsBetween(start: unknown, asOf: unknown): number | null {
  const s = parseIsoDate(start);
  const e = parseIsoDate(asOf);
  if (!s || !e) return null;
  let years = e.year - s.year;
  if (e.month < s.month || (e.month === s.month && e.day < s.day)) years -= 1;
  return Math.max(0, years);
}
