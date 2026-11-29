/**
 * Reads every extracted rule back (D-044): each rule's rendered phrase, which says what the rule
 * actually does, is compared with the lender's quote in one small model call with no PDF. A rule whose
 * phrase says something different gets a flag with the reason. Verification never changes a rule.
 */
import { renderRule, type Policy, type RenderVocabulary } from '@lender-match/core';
import type { ExtractionClient } from '../run-extraction';
import { arr, int, obj, str } from '../schema/json-schema';

export type Verdict = { index: number; agrees: boolean; reason: string };

const INSTRUCTIONS = `You check rules extracted from a lender's credit policy. For each item you get the lender's exact words (quote) and a plain-English reading of the rule as it was encoded (rule). Decide whether the rule says the same thing as the quote: same requirement, same direction (at least / at most, yes / no, included / excluded), same numbers and units, same condition. A rule may be narrower than its quote when the quote is a table row covering several programs. Answer for every item. When they disagree, say briefly what differs.`;

const SCHEMA = obj({ verdicts: arr(obj({ index: int(), agrees: { type: 'boolean' }, reason: str() })) });

/** The phrase for each rule, as reviewers see it, using program names. */
export function rulePhrases(policy: Policy, vocab: RenderVocabulary): string[] {
  const names = new Map(policy.programs.map((p) => [p.key, p.name]));
  return policy.rules.map((r) => renderRule(r, vocab, r.program ? names.get(r.program) : null));
}

export async function verifyRules(client: ExtractionClient, model: string, policy: Policy, vocab: RenderVocabulary): Promise<Verdict[]> {
  const phrases = rulePhrases(policy, vocab);
  const items = policy.rules.map((r, index) => ({ index, quote: r.source?.quote ?? '', rule: phrases[index]! }));
  if (!items.length) return [];
  const res = await client.responses.create({
    model,
    instructions: INSTRUCTIONS,
    input: JSON.stringify(items),
    text: { format: { type: 'json_schema', name: 'rule_verdicts', schema: SCHEMA, strict: true } },
    reasoning: { effort: 'low' },
  });
  return (JSON.parse(res.output_text) as { verdicts: Verdict[] }).verdicts;
}

/** The policy with a `reads_differently` flag on every rule the check disagreed with. */
export function applyVerdicts(policy: Policy, verdicts: readonly Verdict[]): Policy {
  const disagree = new Map(verdicts.filter((v) => !v.agrees).map((v) => [v.index, v.reason]));
  return {
    ...policy,
    rules: policy.rules.map((rule, i) =>
      disagree.has(i) ? { ...rule, flags: [...rule.flags, { code: 'reads_differently', message: disagree.get(i)! }] } : rule,
    ),
  };
}
