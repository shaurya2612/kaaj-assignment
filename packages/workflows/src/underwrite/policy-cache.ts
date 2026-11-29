/** Per-worker cache of precompiled published policies (keyed by immutable policyVersionId) and taxonomy indexes. */
import {
  buildTaxonomyIndex,
  compilePolicy,
  type CompiledPolicy,
  type TaxonomyCatalog,
  type TaxonomyIndex,
} from '@lender-match/core';
import type { PublishedPolicyRecord } from '@lender-match/db';

export function createPolicyCache() {
  const compiledByVersion = new Map<string, CompiledPolicy>();
  let cachedTaxonomyKey = '';
  let cachedTaxonomyIndex: TaxonomyIndex | null = null;

  return {
    /** Returns a precompiled policy for `record.policyVersionId`, compiling once on first miss. */
    compile(record: PublishedPolicyRecord): CompiledPolicy {
      const hit = compiledByVersion.get(record.policyVersionId);
      if (hit) return hit;
      const compiled = compilePolicy(record.policy);
      compiledByVersion.set(record.policyVersionId, compiled);
      return compiled;
    },

    /** Returns a cached ancestor/descendant index for the active taxonomy, rebuilding only if codes change. */
    taxonomyIndex(taxonomy: TaxonomyCatalog): TaxonomyIndex {
      const key = `${taxonomy.industries.length}:${taxonomy.equipmentTypes.length}:${taxonomy.industries.map((i) => i.code).join(',')}|${taxonomy.equipmentTypes.map((e) => e.code).join(',')}`;
      if (cachedTaxonomyIndex && cachedTaxonomyKey === key) return cachedTaxonomyIndex;
      cachedTaxonomyKey = key;
      cachedTaxonomyIndex = buildTaxonomyIndex(taxonomy);
      return cachedTaxonomyIndex;
    },

    size: () => compiledByVersion.size,
  };
}
export type PolicyCache = ReturnType<typeof createPolicyCache>;
