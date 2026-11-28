/**
 * What changed between a lender's published policy and a new draft (D-048), for the review screen.
 * Programs are matched by name, since keys are regenerated on each extraction. A rule is the same rule
 * when it has the same program, operator, field and condition; then its value, severity, missing-data
 * outcome and message are compared. Review state, flags, quotes and confidence are not compared.
 */
import type { Policy, Program } from './policy';
import type { Rule } from './rule';
import { stableJson } from './stable-json';

export type Change<T, K extends string> = { before: T; after: T; changed: K[] };
export type ProgramField = 'rank' | 'appliesWhen' | 'description' | 'rateNote';
export type RuleField = 'value' | 'severity' | 'whenMissing' | 'message';

export type PolicyDiff = {
  programs: { added: Program[]; removed: Program[]; changed: Change<Program, ProgramField>[] };
  rules: { added: Rule[]; removed: Rule[]; changed: Change<Rule, RuleField>[]; unchanged: number };
};

const PROGRAM_FIELDS: ProgramField[] = ['rank', 'appliesWhen', 'description', 'rateNote'];
const RULE_FIELDS: RuleField[] = ['value', 'severity', 'whenMissing', 'message'];

export const programName = (name: string): string => name.toLowerCase().replace(/\s+/g, ' ').trim();

const differing = <T extends object, K extends keyof T & string>(a: T, b: T, keys: K[]): K[] =>
  keys.filter((k) => stableJson(a[k]) !== stableJson(b[k]));

function ruleIdentity(policy: Policy): (rule: Rule) => string {
  const names = new Map(policy.programs.map((p) => [p.key, programName(p.name)]));
  return (r) => stableJson([r.program === null ? null : (names.get(r.program) ?? r.program), r.operator, r.field, r.appliesWhen]);
}

/** Pairs items with the same identity: equal ones first, then the rest in document order. */
function pairUp<T>(before: T[], after: T[], idOf: { before: (x: T) => string; after: (x: T) => string }, equal: (a: T, b: T) => boolean) {
  const pairs: [T, T][] = [];
  const left = [...after];
  const removed: T[] = [];
  const unmatched: T[] = [];
  for (const b of before) {
    const i = left.findIndex((a) => idOf.after(a) === idOf.before(b) && equal(b, a));
    if (i >= 0) pairs.push([b, left.splice(i, 1)[0]!]);
    else unmatched.push(b);
  }
  for (const b of unmatched) {
    const i = left.findIndex((a) => idOf.after(a) === idOf.before(b));
    if (i >= 0) pairs.push([b, left.splice(i, 1)[0]!]);
    else removed.push(b);
  }
  return { pairs, removed, added: left };
}

export function diffPolicies(published: Policy, draft: Policy): PolicyDiff {
  const byName = (p: Program) => programName(p.name);
  const progs = pairUp(published.programs, draft.programs, { before: byName, after: byName }, () => true);
  const programChanges = progs.pairs
    .map(([before, after]) => ({ before, after, changed: differing(before, after, PROGRAM_FIELDS) }))
    .filter((c) => c.changed.length);

  const ids = { before: ruleIdentity(published), after: ruleIdentity(draft) };
  const rules = pairUp(published.rules, draft.rules, ids, (a, b) => differing(a, b, RULE_FIELDS).length === 0);
  const ruleChanges = rules.pairs.map(([before, after]) => ({ before, after, changed: differing(before, after, RULE_FIELDS) }));

  return {
    programs: { added: progs.added, removed: progs.removed, changed: programChanges },
    rules: {
      added: rules.added,
      removed: rules.removed,
      changed: ruleChanges.filter((c) => c.changed.length),
      unchanged: ruleChanges.filter((c) => !c.changed.length).length,
    },
  };
}
