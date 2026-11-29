/**
 * What rendering and checking rules need from the catalog (D-044): each field's label, input type and
 * unit; each code's label; each field's valid options (US states, a taxonomy, or enum options); and
 * each field's valid range; and which fields the core checklist covers.
 * Loaded once per extraction or review screen. A draft's own provisional fields are included only
 * when its version id is given (D-056).
 */
import { US_STATES, type FieldInfo, type FieldValidation, type InputType, type RenderVocabulary } from '@lender-match/core';
import type { Database } from '../client';
import { equipmentTypes, fieldDefinitions, industries } from '../schema';
import { visibleFields } from './field-visibility';

export type CatalogContext = {
  vocabulary: RenderVocabulary;
  /** The valid options for a field, or null when it takes free values. */
  optionsOf(fieldKey: string): ReadonlySet<string> | null;
  /** The field's limits (min, max, whole number), or null when it has none. */
  validationOf(fieldKey: string): FieldValidation | null;
  /** Which fields the core-field checklist covers, and what each derived field is computed from (D-013). */
  checklist: { coreFields: string[]; derivedFrom: Record<string, string[]> };
};

export async function loadCatalogContext(db: Database, versionId?: string | null): Promise<CatalogContext> {
  const [fields, inds, equip] = await Promise.all([
    db.select().from(fieldDefinitions).where(visibleFields(versionId)),
    db.select({ code: industries.code, label: industries.label }).from(industries),
    db.select({ code: equipmentTypes.code, label: equipmentTypes.label }).from(equipmentTypes),
  ]);
  const info = new Map<string, FieldInfo>(fields.map((f) => [f.key, { label: f.label, inputType: f.inputType as InputType, unit: f.unit }]));
  const labels: Record<string, Map<string, string>> = {
    'taxonomy:industry': new Map(inds.map((c) => [c.code, c.label])),
    'taxonomy:equipment': new Map(equip.map((c) => [c.code, c.label])),
    us_states: new Map(US_STATES.map((s) => [s, s])),
  };
  const sourceOf = new Map(fields.map((f) => [f.key, f.optionsSource]));
  const validation = new Map(fields.map((f) => [f.key, (f.validation ?? null) as FieldValidation | null]));
  for (const f of fields) {
    if (f.optionsSource?.startsWith('enum:')) labels[f.optionsSource] = new Map((f.options ?? []).map((o) => [o.value, o.label]));
  }
  const optionLabels = (key: string) => {
    const source = sourceOf.get(key);
    return source ? labels[source] : undefined;
  };
  return {
    vocabulary: { field: (key) => info.get(key), codeLabel: (key, code) => optionLabels(key)?.get(code) },
    optionsOf: (key) => {
      const map = optionLabels(key);
      return map ? new Set(map.keys()) : null;
    },
    validationOf: (key) => validation.get(key) ?? null,
    checklist: {
      coreFields: fields.filter((f) => f.tier === 'core').map((f) => f.key),
      derivedFrom: Object.fromEntries(fields.filter((f) => f.derivedFrom).map((f) => [f.key, f.derivedFrom!.fields])),
    },
  };
}
