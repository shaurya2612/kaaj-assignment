/** Application completeness checks over active core fields in play (D-025, D-030, D-032). */
import type { FieldScope } from '../enums';
import type { FieldDefinition } from '../fields/field-definition';
import { deriveFeatures } from './derive';
import { isFieldAsked } from './in-play';
import type { FeatureMap, TaxonomyCatalog } from './types';

/** Core fields intentionally optional so blank PayNet triggers fallbacks and open bankruptcies stay open. */
export const OPTIONAL_CORE_FIELDS = new Set(['credit.paynet', 'guarantor.bankruptcy_discharge_date']);

export type MissingRequiredField = { field: string; label: string; message: string };
export type CompletenessResult = { complete: boolean; missing: MissingRequiredField[] };

type CatalogEntry = FieldDefinition & { status?: 'active' | 'provisional' };

/** Checks whether every required core field in play for `scope` has a non-empty answer. */
export function checkCompleteness(
  answers: FeatureMap,
  catalog: readonly CatalogEntry[],
  scope: FieldScope | 'all' = 'all',
  options?: { taxonomy?: TaxonomyCatalog; asOf?: string | Date },
): CompletenessResult {
  const features =
    options?.taxonomy && options.asOf ? deriveFeatures(answers, options.asOf, options.taxonomy) : answers;
  const catalogMap = new Map(catalog.map((f) => [f.key, f]));
  const corpOnly = scope === 'all' && answers['deal.has_guarantor'] === false;
  const missing: MissingRequiredField[] = [];

  for (const field of catalog) {
    if (field.status === 'provisional' || field.tier !== 'core') continue;
    if (scope !== 'all' && field.scope !== scope) continue;
    if (OPTIONAL_CORE_FIELDS.has(field.key)) continue;
    if (corpOnly && field.key.startsWith('guarantor.')) continue;
    if (!isFieldAsked(field, features, options?.taxonomy, catalogMap)) continue;
    const val = answers[field.key];
    if (val === undefined || val === null || val === '') {
      missing.push({ field: field.key, label: field.label, message: `${field.label} is missing. Add it and check again.` });
    }
  }

  return { complete: missing.length === 0, missing };
}
