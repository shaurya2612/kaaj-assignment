/**
 * The filters a reviewer can set on the policy rules (D-061): program, how strict, review status and
 * whether the checks flagged it. An empty group means "any"; the groups narrow together.
 */
import type { ReviewRule, ReviewStatus } from '@/lib/api-types';
import { hasProblem } from './rule-parts';

/** The program key, or EVERY_DEAL for rules that apply to every deal. */
export const EVERY_DEAL = '*';
export type CheckState = 'flagged' | 'clear';

export type RuleFilters = { programs: string[]; severities: ReviewRule['severity'][]; statuses: ReviewStatus[]; checks: CheckState[] };
export const NO_FILTERS: RuleFilters = { programs: [], severities: [], statuses: [], checks: [] };

export const programOf = (r: Pick<ReviewRule, 'program'>) => r.program ?? EVERY_DEAL;
export const checkStateOf = (r: Pick<ReviewRule, 'flags'>): CheckState => (hasProblem(r.flags) ? 'flagged' : 'clear');

const allows = <T>(chosen: T[], value: T) => !chosen.length || chosen.includes(value);

export function matchesFilters(rule: ReviewRule, f: RuleFilters): boolean {
  return allows(f.programs, programOf(rule)) && allows(f.severities, rule.severity) && allows(f.statuses, rule.reviewStatus) && allows(f.checks, checkStateOf(rule));
}

/** How many choices are set, for the Filters button. */
export const filterCount = (f: RuleFilters) => f.programs.length + f.severities.length + f.statuses.length + f.checks.length;

/** Ticks or unticks one choice in a group. */
export function toggle<K extends keyof RuleFilters>(f: RuleFilters, group: K, value: RuleFilters[K][number], on: boolean): RuleFilters {
  const list = f[group] as RuleFilters[K][number][];
  return { ...f, [group]: on ? [...list, value] : list.filter((v) => v !== value) };
}
