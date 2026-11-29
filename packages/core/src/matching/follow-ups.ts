/** Per-lender follow-up question ordering (D-015): drop failed programs, ask conditions first, best rank & hard rules first. */
import type { FieldDefinition } from '../fields/field-definition';
import type { Policy } from '../policy/policy';
import { askedSourcesFor } from './asked-sources';
import { buildVocabulary } from './explain';
import { isFieldAsked } from './in-play';
import { evaluateCandidates } from './program-candidates';
import type { FeatureMap, TaxonomyCatalog } from './types';

export type LenderFollowUp = {
  field: string;
  unlocksProgram: string;
  unlocksRank: number;
  hard: boolean;
  fromCondition: boolean;
};

const better = (a: LenderFollowUp, b: LenderFollowUp) =>
  Number(a.hard) - Number(b.hard) ||
  b.unlocksRank - a.unlocksRank ||
  Number(a.fromCondition) - Number(b.fromCondition);

export function lenderFollowUps(input: {
  policy: Policy;
  features: FeatureMap;
  catalog: readonly FieldDefinition[];
  taxonomy: TaxonomyCatalog;
}): LenderFollowUp[] {
  const catalogMap = new Map(input.catalog.map((f) => [f.key, f]));
  const vocab = buildVocabulary(input.catalog, input.taxonomy);
  const { candidates } = evaluateCandidates(
    input.policy,
    { features: input.features, taxonomy: input.taxonomy, catalog: catalogMap },
    vocab,
  );
  const bestByField = new Map<string, LenderFollowUp>();
  const answered = (f: string) =>
    input.features[f] !== undefined && input.features[f] !== null && input.features[f] !== '';

  const consider = (raw: string, entry: Omit<LenderFollowUp, 'field'>) => {
    for (const f of askedSourcesFor(raw, catalogMap, input.features)) {
      const def = catalogMap.get(f);
      if (!def || def.tier === 'derived' || answered(f) || !isFieldAsked(def, input.features, input.taxonomy, catalogMap)) {
        continue;
      }
      const next: LenderFollowUp = { field: f, ...entry };
      const prev = bestByField.get(f);
      if (!prev || better(next, prev) > 0) bestByField.set(f, next);
    }
  };

  const confirmedRanks = candidates.filter((c) => c.state === 'confirmed').map((c) => c.program.rank);
  const bestConfirmedRank = confirmedRanks.length ? Math.min(...confirmedRanks) : Infinity;

  for (const c of candidates) {
    if (c.state === 'out' || (c.state === 'pending' && c.program.rank >= bestConfirmedRank)) continue;
    for (const f of c.conditionMissing) {
      consider(f, { unlocksProgram: c.program.name, unlocksRank: c.program.rank, hard: true, fromCondition: true });
    }
    for (const cr of c.criteria) {
      if (cr.outcome !== 'unknown' || (cr.severity !== 'hard' && cr.severity !== 'soft')) continue;
      const missing = cr.missingFields.length ? cr.missingFields : cr.field ? [cr.field] : [];
      for (const f of missing) {
        consider(f, {
          unlocksProgram: c.program.name,
          unlocksRank: c.program.rank,
          hard: cr.severity === 'hard',
          fromCondition: false,
        });
      }
    }
  }

  return [...bestByField.values()].sort(
    (a, b) =>
      Number(b.hard) - Number(a.hard) ||
      a.unlocksRank - b.unlocksRank ||
      Number(b.fromCondition) - Number(a.fromCondition) ||
      a.field.localeCompare(b.field),
  );
}
