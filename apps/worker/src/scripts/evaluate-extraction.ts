/**
 * Scores extractions against the reviewed seed policies, which double as the answer key (D-063,
 * D-071). Precision is exact rules over rules extracted; recall is exact rules over rules in the
 * reviewed policy. A "close" rule has the right program, field and operator but another value,
 * condition or severity.
 */
import type { LenderSeed } from '@lender-match/db';
import { scoreExtraction } from './score-extraction';

type Output = Parameters<typeof scoreExtraction>[1];

/** The reviewed policy in the shape the scorer compares. Other text isn't in seeds, so it isn't scored. */
export function answerKeyOf(seed: LenderSeed): Output {
  const { programs, rules, unmapped, coreChecklist } = seed.policy;
  return {
    programs,
    rules: rules.map((r) => ({ ...r, value: (r as { value?: unknown }).value ?? null })),
    unmapped: unmapped.map((c) => ({ kind: c.kind ?? 'other', term: c.term })),
    notRequirements: [],
    coreChecklist,
  };
}

export type LenderScore = { slug: string; expected: number; got: number; exact: number; close: number; precision: number; recall: number };

const ratio = (n: number, d: number) => (d ? n / d : 0);

export function lenderScore(seed: LenderSeed, output: unknown): LenderScore {
  const raw = output as Partial<Output>;
  const got = { programs: raw.programs ?? [], rules: raw.rules ?? [], unmapped: raw.unmapped ?? [], notRequirements: raw.notRequirements ?? [], coreChecklist: [] };
  const { rules } = scoreExtraction(answerKeyOf(seed), got);
  return {
    slug: seed.policy.lender.slug,
    expected: rules.expected,
    got: rules.got,
    exact: rules.exact,
    close: rules.close,
    precision: ratio(rules.exact, rules.got),
    recall: ratio(rules.exact, rules.expected),
  };
}

const pct = (x: number) => `${(x * 100).toFixed(0)}%`.padStart(9);

/** A table with one row per lender and a total row pooled over every rule. */
export function formatScores(scores: LenderScore[]): string {
  const total = scores.reduce((t, s) => ({ expected: t.expected + s.expected, got: t.got + s.got, exact: t.exact + s.exact, close: t.close + s.close }), { expected: 0, got: 0, exact: 0, close: 0 });
  const row = (name: string, s: Omit<LenderScore, 'slug' | 'precision' | 'recall'>) =>
    `${name.padEnd(26)}${String(s.expected).padStart(9)}${String(s.got).padStart(10)}${String(s.exact).padStart(7)}${String(s.close).padStart(7)}${pct(ratio(s.exact, s.got))}${pct(ratio(s.exact, s.expected))}`;
  return [
    `${'Lender'.padEnd(26)}${'Reviewed'.padStart(9)}${'Extracted'.padStart(10)}${'Exact'.padStart(7)}${'Close'.padStart(7)}${'Precision'.padStart(10)}${'Recall'.padStart(8)}`,
    ...scores.map((s) => row(s.slug, s)),
    row('All lenders', total),
  ].join('\n');
}
