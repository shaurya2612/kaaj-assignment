/** How a change since the published version is said to a reviewer (D-048, D-060). */
import type { PolicyDiff, ProgramField, RuleField } from '@lender-match/core';

export const RULE_FIELD_WORD: Record<RuleField, string> = {
  value: 'the limit or list',
  severity: 'how strict it is',
  whenMissing: 'what happens when the answer is missing',
  message: 'the note shown with it',
};

export const PROGRAM_FIELD_WORD: Record<ProgramField, string> = {
  rank: 'its order',
  appliesWhen: 'who it applies to',
  description: 'its description',
  rateNote: 'its rate note',
};

/** "the limit or list and how strict it is". */
export function listWords(words: string[]): string {
  if (words.length <= 1) return words[0] ?? '';
  return `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
}

/** How many things changed: what the tab's count shows. */
export function changeCount(diff: PolicyDiff): number {
  const { programs: p, rules: r } = diff;
  return p.added.length + p.removed.length + p.changed.length + r.added.length + r.removed.length + r.changed.length;
}
