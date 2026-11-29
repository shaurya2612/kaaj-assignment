/**
 * A rule on a field that isn't in the catalog can't be saved or evaluated, so it becomes an unmapped
 * clause of kind `field` instead (D-049). The reviewer then picks an existing field, creates the field
 * (D-039), or dismisses it, like any other requirement without a field.
 */
import type { Policy, RenderVocabulary, UnmappedClause } from '@lender-match/core';

export function parkUnknownFields(policy: Policy, vocab: RenderVocabulary): Policy {
  const unknown = policy.rules.filter((r) => r.field !== null && !vocab.field(r.field));
  if (!unknown.length) return policy;
  const parked: UnmappedClause[] = unknown.map((r) => ({
    source: r.source ?? { page: 1, quote: r.message ?? r.field! },
    reason: `Extraction used "${r.field}", which isn't a field in the catalog${r.message ? `: ${r.message}` : ''}.`,
    category: 'unmapped',
    kind: 'field',
    term: r.field,
    candidatesConsidered: [],
    fairLendingConcern: null,
  }));
  return { ...policy, rules: policy.rules.filter((r) => !unknown.includes(r)), unmapped: [...policy.unmapped, ...parked] };
}
