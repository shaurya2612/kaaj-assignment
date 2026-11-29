/**
 * Required policy rules that no deal could pass together (D-097): two ranges on one field that don't
 * overlap, two "is one of" lists with nothing in common, an "is one of" list wholly excluded by an
 * "is not", or "must be Yes" beside "must be No". Two rules count only when they apply to the same
 * deals: the same program or one lender-wide, and the same condition or one without any. Rules
 * under different conditions may never meet, so they're left alone rather than guessed at.
 */
import type { Policy } from './policy';
import type { Rule, RuleFlag } from './rule';
import { stableJson } from './stable-json';

export const CONTRADICTS = 'contradicts';

const together = (a: Rule, b: Rule) =>
  (a.program === b.program || a.program === null || b.program === null) &&
  (a.appliesWhen === null || b.appliesWhen === null || stableJson(a.appliesWhen) === stableJson(b.appliesWhen));

function range(r: Rule): [number, number] | null {
  if (r.operator === 'min') return [r.value, Infinity];
  if (r.operator === 'max') return [-Infinity, r.value];
  if (r.operator === 'between') return r.value;
  return null;
}

/** Whether two required rules on the same field can never both pass. */
export function clash(a: Rule, b: Rule): boolean {
  if (a.field === null || a.field !== b.field || a.severity !== 'hard' || b.severity !== 'hard' || !together(a, b)) return false;
  const [ra, rb] = [range(a), range(b)];
  if (ra && rb) return ra[0] > rb[1] || rb[0] > ra[1];
  const ops = new Set([a.operator, b.operator]);
  if (ops.has('is_true') && ops.has('is_false')) return true;
  const list = (r: Rule) => (r.operator === 'in' || r.operator === 'not_in' ? r.value.map(String) : []);
  if (a.operator === 'in' && b.operator === 'in') return !list(a).some((v) => list(b).includes(v));
  const allowed = a.operator === 'in' ? a : b.operator === 'in' ? b : null;
  const excluded = a.operator === 'not_in' ? a : b.operator === 'not_in' ? b : null;
  return !!allowed && !!excluded && list(allowed).every((v) => list(excluded).includes(v));
}

/** Every pair of rule positions that clash. Rejected rules are left out: publishing deletes them. */
export function findContradictions(policy: Pick<Policy, 'rules'>): [number, number][] {
  const live = policy.rules.map((r, i) => ({ r, i })).filter(({ r }) => r.reviewStatus !== 'rejected');
  const pairs: [number, number][] = [];
  for (let x = 0; x < live.length; x++)
    for (let y = x + 1; y < live.length; y++) if (clash(live[x]!.r, live[y]!.r)) pairs.push([live[x]!.i, live[y]!.i]);
  return pairs;
}

/** A flag for each rule in a clash, naming the other rule in words (`describe`). */
export function contradictionFlags(policy: Pick<Policy, 'rules'>, describe: (index: number) => string): RuleFlag[][] {
  const flags: RuleFlag[][] = policy.rules.map(() => []);
  for (const [a, b] of findContradictions(policy)) {
    flags[a]!.push({ code: CONTRADICTS, message: `No deal can meet both this and “${describe(b)}”.` });
    flags[b]!.push({ code: CONTRADICTS, message: `No deal can meet both this and “${describe(a)}”.` });
  }
  return flags;
}
