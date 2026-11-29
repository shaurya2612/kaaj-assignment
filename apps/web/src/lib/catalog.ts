/**
 * The field catalog and taxonomies, turned into what the review screen needs: labels for the rule
 * renderer (D-044), the options a reviewer can pick for a field, and text with field keys replaced
 * by their labels (reviewers never see `guarantor.fico`, D-052).
 */
import { US_STATES, vocabularyFrom, type FieldInfo, type RenderVocabulary } from '@lender-match/core/browser';
import type { Field, Taxonomy } from './api-types';

export type Option = { value: string; label: string };

export type Catalog = {
  vocab: RenderVocabulary;
  fields: Field[];
  field(key: string): Field | undefined;
  /** What a select field can hold, or null for fields without a fixed list. */
  options(key: string): Option[] | null;
  /** Free text (model notes, check messages) with field keys swapped for labels, and "boolean" said plainly. */
  humanize(text: string): string;
};

const FIELD_KEY = /\b(?:business|deal|guarantor|credit|loan|equipment)\.[a-z][a-z0-9_]*\b/g;

export function buildCatalog(fields: Field[], taxonomy: Taxonomy): Catalog {
  const byKey = new Map(fields.map((f) => [f.key, f]));
  const toOptions = (list: { code: string; label: string }[]) => list.map((t) => ({ value: t.code, label: t.label }));
  const sources: Record<string, Option[]> = {
    'taxonomy:industry': toOptions(taxonomy.industries),
    'taxonomy:equipment': toOptions(taxonomy.equipmentTypes),
    us_states: US_STATES.map((s) => ({ value: s, label: s })),
  };
  const options = (key: string): Option[] | null => {
    const f = byKey.get(key);
    if (!f?.optionsSource) return null;
    return sources[f.optionsSource] ?? f.options ?? null;
  };
  const info: Record<string, FieldInfo> = Object.fromEntries(fields.map((f) => [f.key, { label: f.label, inputType: f.inputType, unit: f.unit }]));
  const base = vocabularyFrom(info);
  const vocab: RenderVocabulary = {
    field: base.field,
    codeLabel: (fieldKey, code) => options(fieldKey)?.find((o) => o.value === code)?.label,
  };
  return {
    vocab,
    fields,
    field: (key) => byKey.get(key),
    options,
    humanize: (text) =>
      text.replace(FIELD_KEY, (key) => (byKey.has(key) ? `“${byKey.get(key)!.label}”` : key)).replace(/\bboolean\b/g, 'yes-or-no'),
  };
}
