/**
 * Every number a rule uses must be readable from its quote (D-007), which catches misread digits and
 * invented thresholds. A quote number also counts in the forms extraction is told to write (D-043):
 * a percentage as a fraction (60% → 0.6), "over N" as N + 1, "under N" as N − 1, years as months.
 * Lookup tables are left out: their quote is the table's heading, and the reviewer sees the grid.
 */
import { type Policy, type Rule, type RuleFlag } from '@lender-match/core';

const SCALE: Record<string, number> = { k: 1e3, thousand: 1e3, m: 1e6, mm: 1e6, million: 1e6 };
const WORD_NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const NUMBER = /(\d+(?:\.\d+)?)\s*(k|thousand|mm|m|million)?\b\s*(%)?/gi;

/** Each number in the quote with the readings a rule may use for it. */
export function quoteReadings(quote: string): number[] {
  const text = quote.replace(/(\d),(?=\d{3}\b)/g, '$1');
  const readings: number[] = [];
  for (const [, digits, scale, percent] of text.matchAll(NUMBER)) {
    const n = Number(digits) * (scale ? SCALE[scale.toLowerCase()]! : 1);
    readings.push(n, n + 1, n - 1, n * 12);
    if (percent) readings.push(n / 100);
  }
  for (const w of text.toLowerCase().match(/[a-z]+/g) ?? []) {
    const n = WORD_NUMBERS.indexOf(w);
    if (n > 0) readings.push(n, n + 1, n - 1, n * 12);
  }
  return readings;
}

/** The numbers anywhere in a value or JSONLogic condition, ignoring booleans and nulls. */
export function logicNumbers(node: unknown): number[] {
  if (typeof node === 'number') return [node];
  if (Array.isArray(node)) return node.flatMap(logicNumbers);
  if (node && typeof node === 'object') return Object.values(node).flatMap(logicNumbers);
  return [];
}

/** The numbers a rule uses: its thresholds, rate adjustment and condition. Zero is left out ("no liens"). */
export function ruleNumbers(rule: Rule): number[] {
  const own =
    rule.operator === 'min' || rule.operator === 'max'
      ? [rule.value]
      : rule.operator === 'between'
        ? rule.value
        : rule.operator === 'rate_adjustment'
          ? [rule.value.minPct, rule.value.maxPct]
          : rule.operator === 'expression' || rule.operator === 'in' || rule.operator === 'not_in'
            ? logicNumbers(rule.value)
            : [];
  return [...new Set([...own, ...logicNumbers(rule.appliesWhen)])].filter((n) => n !== 0);
}

const same = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a));

export function missingNumbers(rule: Rule): number[] {
  if (!rule.source || rule.operator === 'lookup') return [];
  const readings = quoteReadings(rule.source.quote);
  return ruleNumbers(rule).filter((n) => !readings.some((r) => same(r, n)));
}

export const numberCheck = (policy: Policy): RuleFlag[][] =>
  policy.rules.map((rule) => {
    const missing = missingNumbers(rule);
    if (!missing.length) return [];
    const list = missing.join(', ');
    return [{ code: 'number_not_in_quote', message: `${list} ${missing.length === 1 ? "isn't" : "aren't"} in the quote.` }];
  });
