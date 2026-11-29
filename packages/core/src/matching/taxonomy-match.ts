/** Hierarchy-aware taxonomy code matching with optional precomputed ancestor/descendant indexes (D-017, D-074). */
import type { FieldDefinition } from '../fields/field-definition';
import { ancestorsAndSelf, type TaxonomyNode } from '../fields/taxonomy';
import type { TaxonomyIndex, TaxonomyLookupIndex } from './compile';
import type { TaxonomyCatalog } from './types';

export type TaxonomyMatch = 'match' | 'no_match' | 'ambiguous';

export function taxonomyNodesFor(
  fieldKey: string,
  catalogMap: ReadonlyMap<string, FieldDefinition>,
  taxonomy: TaxonomyCatalog,
): readonly TaxonomyNode[] | null {
  const source = catalogMap.get(fieldKey)?.optionsSource;
  if (source === 'taxonomy:industry') return taxonomy.industries;
  if (source === 'taxonomy:equipment') return taxonomy.equipmentTypes;
  return null;
}

export function taxonomyIndexFor(
  fieldKey: string,
  catalogMap: ReadonlyMap<string, FieldDefinition>,
  taxonomyIndex?: TaxonomyIndex,
): TaxonomyLookupIndex | undefined {
  if (!taxonomyIndex) return undefined;
  const source = catalogMap.get(fieldKey)?.optionsSource;
  if (source === 'taxonomy:industry') return taxonomyIndex.industries;
  if (source === 'taxonomy:equipment') return taxonomyIndex.equipmentTypes;
  return undefined;
}

/**
 * Matches `actual` against `listed` codes using ancestor links (D-017).
 * Returns `'ambiguous'` when the applicant picked a group code that is an ancestor of a listed code.
 */
export function matchTaxonomyCode(
  actual: string,
  listed: readonly string[],
  nodes: readonly TaxonomyNode[],
  index?: TaxonomyLookupIndex,
): TaxonomyMatch {
  if (index) {
    const ancestors = index.ancestors.get(actual);
    if (ancestors ? listed.some((c) => ancestors.has(c)) : listed.includes(actual)) return 'match';
    const descendants = index.descendants.get(actual);
    if (descendants && listed.some((c) => descendants.has(c))) return 'ambiguous';
    return 'no_match';
  }
  const ancestors = ancestorsAndSelf(actual, nodes);
  if (listed.some((code) => ancestors.includes(code))) return 'match';
  if (listed.some((code) => ancestorsAndSelf(code, nodes).includes(actual))) return 'ambiguous';
  return 'no_match';
}
