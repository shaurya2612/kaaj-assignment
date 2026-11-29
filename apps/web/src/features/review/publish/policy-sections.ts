/**
 * How the Final review lays a policy out (D-092): "For every deal" first, then each program in rank
 * order; inside each, what's required, what's preferred, then what the lender will also ask for.
 */
import type { Rule } from '@lender-match/core';
import type { Program, ReviewRule } from '@/lib/api-types';

export type RuleGroup = 'required' | 'preferred' | 'also';

export const GROUP_TITLE: Record<RuleGroup, string> = {
  required: 'Required',
  preferred: 'Preferred: missing these lowers the fit score',
  also: 'The lender will also ask for',
};

const GROUP_ORDER: RuleGroup[] = ['required', 'preferred', 'also'];

export const groupOf = (rule: Pick<Rule, 'severity'>): RuleGroup =>
  rule.severity === 'hard' ? 'required' : rule.severity === 'soft' ? 'preferred' : 'also';

/** Sorts rules by group, keeping their order within a group. */
export const byGroup = <T,>(items: readonly T[], ruleOf: (item: T) => Pick<Rule, 'severity'>): T[] =>
  items
    .map((item, i) => ({ item, i, g: GROUP_ORDER.indexOf(groupOf(ruleOf(item))) }))
    .sort((a, b) => a.g - b.g || a.i - b.i)
    .map((x) => x.item);

export type Section = { key: string | null; title: string; program: Program | null };

/** "For every deal", then the programs in rank order. */
export function sectionsOf(programs: readonly Program[]): Section[] {
  return [
    { key: null, title: 'For every deal', program: null },
    ...[...programs].sort((a, b) => a.rank - b.rank).map((p) => ({ key: p.key, title: p.name, program: p })),
  ];
}

/** The rules that will be published: a rejected rule is left out (D-050). */
export const publishable = (rules: readonly ReviewRule[]) => rules.filter((r) => r.reviewStatus !== 'rejected');

/** A section's rules split into its three groups, leaving out empty groups. */
export function groupsOf<T extends Pick<Rule, 'severity'>>(rules: readonly T[]): { group: RuleGroup; rules: T[] }[] {
  return GROUP_ORDER.map((group) => ({ group, rules: rules.filter((r) => groupOf(r) === group) })).filter((g) => g.rules.length);
}
