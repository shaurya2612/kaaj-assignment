/** Determines whether a field is in play for an application given its `askWhen` condition (D-025). */
import type { FieldDefinition } from '../fields/field-definition';
import { evaluateJsonLogic } from '../jsonlogic/evaluate';
import { evaluateCondition } from './condition';
import type { FeatureMap, TaxonomyCatalog } from './types';

export type InPlayStatus =
  | { state: 'in_play' }
  | { state: 'not_in_play' }
  | { state: 'unknown'; missingFields: string[] };

/** Evaluates whether a field's `askWhen` holds, is false (`not_in_play`), or cannot be told yet. */
export function inPlayStatus(
  field: Pick<FieldDefinition, 'askWhen'>,
  features: FeatureMap,
  taxonomy?: TaxonomyCatalog,
  catalogMap?: ReadonlyMap<string, FieldDefinition>,
): InPlayStatus {
  if (field.askWhen === null) return { state: 'in_play' };
  const result =
    taxonomy && catalogMap
      ? evaluateCondition(field.askWhen, features, taxonomy, catalogMap)
      : evaluateJsonLogic(field.askWhen, features);
  if (result.status === 'missing') return { state: 'unknown', missingFields: result.fields };
  return result.value ? { state: 'in_play' } : { state: 'not_in_play' };
}

/** True only when the field should currently be asked (used by forms and question ranking). */
export function isFieldAsked(
  field: Pick<FieldDefinition, 'askWhen'>,
  features: FeatureMap,
  taxonomy?: TaxonomyCatalog,
  catalogMap?: ReadonlyMap<string, FieldDefinition>,
): boolean {
  return inPlayStatus(field, features, taxonomy, catalogMap).state === 'in_play';
}
