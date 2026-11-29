/** Maps derived field keys to their askable input fields (D-027, D-031). */
import type { FieldDefinition } from '../fields/field-definition';
import type { FeatureMap } from './types';

/**
 * Returns the askable source fields behind `fieldKey`: itself if not derived, or the leaf
 * fields from `derivedFrom.fields` (guarding against cycles). When expanding a derived field
 * with `features` supplied, already-answered sources are excluded so follow-ups ask only
 * what's still missing.
 */
export function askedSourcesFor(
  fieldKey: string,
  catalogMap: ReadonlyMap<string, FieldDefinition>,
  features?: FeatureMap,
  seen = new Set<string>(),
): string[] {
  const def = catalogMap.get(fieldKey);
  if (!def || def.tier !== 'derived' || !def.derivedFrom || seen.has(fieldKey)) {
    return [fieldKey];
  }
  seen.add(fieldKey);
  const sources = [...new Set(def.derivedFrom.fields.flatMap((src) => askedSourcesFor(src, catalogMap, undefined, seen)))];
  if (!features) return sources;
  const missing = sources.filter((src) => features[src] === undefined || features[src] === null || features[src] === '');
  return missing.length > 0 ? missing : sources;
}
