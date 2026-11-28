/**
 * Curated industry and equipment taxonomies (D-017). Matching compares exact codes; the parent
 * links let a rule on a group ("trucking") cover its children ("otr_trucking").
 */
import { z } from 'zod';

export const TaxonomyCode = z
  .string()
  .regex(/^[a-z][a-z0-9_]*$/, 'codes are snake_case, e.g. "otr_trucking"');

const TaxonomyNodeBase = z.object({
  code: TaxonomyCode,
  label: z.string().min(1),
  parent: TaxonomyCode.nullable().default(null),
  /** Other wording lenders use for this, matched case-insensitively during extraction. */
  synonyms: z.array(z.string().min(1)).default([]),
  description: z.string().nullable().default(null),
});

export const Industry = TaxonomyNodeBase;
export type Industry = z.output<typeof Industry>;

export const EquipmentType = TaxonomyNodeBase.extend({
  /** Titled vehicles: used for mileage questions (D-025) and titled-asset rules. */
  isVehicle: z.boolean().default(false),
  isTitled: z.boolean().default(false),
  /** Needs a commercial driver's licence to operate (Citizens non-CDL rule). */
  requiresCdl: z.boolean().default(false),
});
export type EquipmentType = z.output<typeof EquipmentType>;

export type TaxonomyNode = { code: string; parent: string | null };

/**
 * Checks a taxonomy list: unique codes, parents that exist, and no cycles.
 * Returns problems; an empty list means it's valid.
 */
export function checkTaxonomy(nodes: readonly TaxonomyNode[]): string[] {
  const problems: string[] = [];
  const byCode = new Map<string, TaxonomyNode>();
  for (const node of nodes) {
    if (byCode.has(node.code)) problems.push(`duplicate code "${node.code}"`);
    byCode.set(node.code, node);
  }
  for (const node of nodes) {
    if (node.parent && !byCode.has(node.parent)) {
      problems.push(`"${node.code}" has unknown parent "${node.parent}"`);
    }
    const seen = new Set<string>([node.code]);
    let current = node.parent ? byCode.get(node.parent) : undefined;
    while (current) {
      if (seen.has(current.code)) {
        problems.push(`cycle through "${node.code}"`);
        break;
      }
      seen.add(current.code);
      current = current.parent ? byCode.get(current.parent) : undefined;
    }
  }
  return problems;
}

/** A code and all of its ancestors, nearest first: otr_trucking → [otr_trucking, trucking, transportation]. */
export function ancestorsAndSelf(code: string, nodes: readonly TaxonomyNode[]): string[] {
  const byCode = new Map(nodes.map((n) => [n.code, n]));
  const chain: string[] = [];
  let current = byCode.get(code);
  while (current && !chain.includes(current.code)) {
    chain.push(current.code);
    current = current.parent ? byCode.get(current.parent) : undefined;
  }
  return chain.length ? chain : [code];
}
