/** What the renderer needs to know about fields and codes, passed in so rendering stays pure (D-044). */
import type { InputType } from '../../enums';

export type FieldInfo = { label: string; inputType: InputType; unit: string | null };

export type RenderVocabulary = {
  field(key: string): FieldInfo | undefined;
  /** The display label of a code (taxonomy code, state, enum option) used in this field; undefined if unknown. */
  codeLabel(fieldKey: string, code: string): string | undefined;
};

/** A vocabulary from plain maps; unknown fields render as their key, unknown codes as themselves. */
export function vocabularyFrom(fields: Record<string, FieldInfo>, codeLabels: Record<string, string> = {}): RenderVocabulary {
  return { field: (key) => fields[key], codeLabel: (_field, code) => codeLabels[code] };
}
