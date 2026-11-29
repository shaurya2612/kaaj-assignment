/**
 * Field impact, step 2 of 2 (D-031): ranks the fields a user can be asked, across all published
 * lenders, by adding up their stored summaries (field-impact.ts). Cost grows with lenders × fields
 * per lender, not with the number of rules. Sign-up asks the top `profile` fields; the rest become
 * follow-up questions (D-015).
 */
import type { FieldDefinition } from '../fields/field-definition';
import type { FieldUse, LenderFieldImpact } from './field-impact';

export type RankedField = {
  field: string;
  /** Sum over lenders of the field's weight: 5.0 means a deciding factor at 5 lenders. */
  score: number;
  /** Lenders that read it at all. */
  lenders: number;
  hardRules: number;
  tier: FieldDefinition['tier'] | null;
  scope: FieldDefinition['scope'];
};

/**
 * Ranks the fields a user can be asked, across all published lenders.
 *
 * Derived fields are never asked, so their weight goes to the fields they're computed from
 * (`equipment.age_years` → `equipment.year`), following `derivedFrom` through any chain. Weights
 * are capped at 1 per lender after this, so a field doesn't score twice for one lender.
 * Sorted by score, then hard-rule count, then core before extended, then key.
 */
export function rankFieldImpact(
  summaries: readonly LenderFieldImpact[],
  catalog: readonly FieldDefinition[],
): RankedField[] {
  const defs = new Map(catalog.map((f) => [f.key, f]));
  const totals = new Map<string, { score: number; lenders: number; hardRules: number }>();

  for (const summary of summaries) {
    const perLender = new Map<string, FieldUse>();
    for (const [field, use] of Object.entries(summary)) {
      for (const asked of askedSources(field, defs)) {
        const prev = perLender.get(asked);
        perLender.set(asked, {
          weight: Math.min(1, Math.max(prev?.weight ?? 0, use.weight)),
          hardRules: (prev?.hardRules ?? 0) + use.hardRules,
        });
      }
    }
    for (const [field, use] of perLender) {
      const t = totals.get(field) ?? { score: 0, lenders: 0, hardRules: 0 };
      t.score += use.weight;
      t.lenders += 1;
      t.hardRules += use.hardRules;
      totals.set(field, t);
    }
  }

  const tierOrder = { core: 0, extended: 1, derived: 2 } as const;
  return [...totals]
    .map(([field, t]) => ({
      field,
      score: round(t.score),
      lenders: t.lenders,
      hardRules: t.hardRules,
      tier: defs.get(field)?.tier ?? null,
      scope: defs.get(field)?.scope ?? null,
    }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.hardRules - a.hardRules ||
        (a.tier ? tierOrder[a.tier] : 3) - (b.tier ? tierOrder[b.tier] : 3) ||
        a.field.localeCompare(b.field),
    );
}

/** The asked fields behind a field: itself if asked, or the inputs of a derived field. */
function askedSources(field: string, defs: Map<string, FieldDefinition>, seen = new Set<string>()): string[] {
  const def = defs.get(field);
  if (!def || def.tier !== 'derived' || !def.derivedFrom || seen.has(field)) return [field];
  seen.add(field);
  return [...new Set(def.derivedFrom.fields.flatMap((f) => askedSources(f, defs, seen)))];
}

const round = (n: number) => Math.round(n * 1000) / 1000;
