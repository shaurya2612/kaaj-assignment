/** Pure entry point: evaluates one published policy against an application's answers (D-018). */
import { deriveFeatures } from './derive';
import { buildVocabulary } from './explain';
import { selectPrograms } from './select-program';
import type { EvaluatePolicyInput, LenderMatch, UnmappedNote } from './types';

function unmappedNotes(input: EvaluatePolicyInput): UnmappedNote[] {
  return input.policy.unmapped
    .filter((c) => c.category === 'unmapped' && !(c as { resolution?: unknown }).resolution)
    .map((c) => ({ quote: c.source.quote, page: c.source.page, reason: c.reason }));
}

export function evaluatePolicy(input: EvaluatePolicyInput): LenderMatch {
  const activeCatalog = input.catalog.filter(
    (f) => (f as { status?: string }).status !== 'provisional',
  );
  const features = input.features ?? deriveFeatures(input.answers, input.asOf, input.taxonomy);
  const catalogMap = new Map(activeCatalog.map((f) => [f.key, f]));
  const vocab = buildVocabulary(activeCatalog, input.taxonomy);
  const selected = selectPrograms(input.policy, { features, taxonomy: input.taxonomy, catalog: catalogMap }, vocab);

  return {
    lenderId: input.lenderId,
    lenderName: input.policy.lender.name,
    policyVersionId: input.policyVersionId,
    ...selected,
    alsoNoted: unmappedNotes(input),
  };
}
