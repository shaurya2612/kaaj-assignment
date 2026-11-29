/** Ranks unanswered follow-up questions across lenders by how many outcomes they can change (D-080). */
import type { FieldDefinition } from '../fields/field-definition';
import type { Policy } from '../policy/policy';
import { askedSourcesFor } from './asked-sources';
import { programPositionScore } from './fit-score';
import { isFieldAsked } from './in-play';
import { distinctPolicyRanks } from './program-candidates';
import type { FeatureMap, LenderMatch, TaxonomyCatalog } from './types';

export type NextQuestion = {
  field: string;
  score: number;
  lendersAffected: number;
  lenderIds: string[];
  hardRules: number;
  tier: FieldDefinition['tier'];
  scope: FieldDefinition['scope'];
  reason: string;
};

type PolicyInputMap = ReadonlyMap<string, Policy> | readonly { lenderId: string; policy: Policy }[];

export function rankNextQuestions(input: {
  matches: readonly LenderMatch[];
  policies: PolicyInputMap;
  features: FeatureMap;
  catalog: readonly FieldDefinition[];
  taxonomy: TaxonomyCatalog;
}): NextQuestion[] {
  const catalogMap = new Map(input.catalog.map((f) => [f.key, f]));
  const policyMap = Array.isArray(input.policies)
    ? new Map(input.policies.map((p) => [p.lenderId, p.policy]))
    : (input.policies as ReadonlyMap<string, Policy>);
  const totals = new Map<string, { score: number; hardRules: number; lenderIds: Set<string> }>();
  const answered = (f: string) => input.features[f] !== undefined && input.features[f] !== null && input.features[f] !== '';

  for (const match of input.matches) {
    if (match.status === 'ineligible') continue;
    const perLender = new Map<string, { weight: number; hard: number }>();
    const add = (raw: string, weight: number, isHard: boolean) => {
      for (const f of askedSourcesFor(raw, catalogMap, input.features)) {
        const def = catalogMap.get(f);
        if (!def || def.tier === 'derived' || answered(f) || !isFieldAsked(def, input.features, input.taxonomy, catalogMap)) continue;
        const prev = perLender.get(f) ?? { weight: 0, hard: 0 };
        perLender.set(f, { weight: Math.min(1, Math.max(prev.weight, weight)), hard: prev.hard + (isHard ? 1 : 0) });
      }
    };

    if (match.status === 'needs_info' && match.pendingBetter) {
      match.pendingBetter.missingFields.forEach((f) => add(f, 1, true));
    } else if (match.status === 'eligible' && match.pendingBetter && match.bestConfirmed) {
      const policy = policyMap.get(match.lenderId);
      const ranks = policy ? distinctPolicyRanks(policy) : [match.pendingBetter.rank, match.bestConfirmed.rank].sort((a, b) => a - b);
      const gain = Math.max(0, programPositionScore(match.pendingBetter.rank, ranks) - programPositionScore(match.bestConfirmed.rank, ranks));
      if (gain > 0) match.pendingBetter.missingFields.forEach((f) => add(f, gain, true));
    }

    for (const c of match.criteria) {
      if (c.severity === 'soft' && c.outcome === 'unknown') {
        (c.missingFields.length ? c.missingFields : c.field ? [c.field] : []).forEach((f) => add(f, 0.25, false));
      }
    }

    for (const [field, entry] of perLender) {
      if (entry.weight <= 0) continue;
      const t = totals.get(field) ?? { score: 0, hardRules: 0, lenderIds: new Set<string>() };
      t.score += entry.weight;
      t.hardRules += entry.hard;
      t.lenderIds.add(match.lenderId);
      totals.set(field, t);
    }
  }

  const tierOrder = { core: 0, extended: 1, derived: 2 } as const;
  return [...totals]
    .map(([field, t]) => {
      const def = catalogMap.get(field)!;
      const n = t.lenderIds.size;
      return {
        field,
        score: Math.round(t.score * 1000) / 1000,
        lendersAffected: n,
        lenderIds: [...t.lenderIds],
        hardRules: t.hardRules,
        tier: def.tier,
        scope: def.scope,
        reason: `Could change ${n} ${n === 1 ? "lender's answer" : "lenders' answers"}`,
      };
    })
    .sort((a, b) => b.score - a.score || b.hardRules - a.hardRules || tierOrder[a.tier] - tierOrder[b.tier] || a.field.localeCompare(b.field));
}
