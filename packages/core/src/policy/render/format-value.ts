/** Formats a rule value for people: $350,000 · 4 years · 60% · Yes · Cannabis (D-044). */
import type { FieldInfo, RenderVocabulary } from './vocabulary';

const grouped = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });

export function formatNumber(value: number, field: FieldInfo | undefined): string {
  if (!field) return grouped(value);
  if (field.inputType === 'currency') return `$${grouped(value)}`;
  if (field.unit === 'ratio') return `${grouped(value * 100)}%`;
  if (field.inputType === 'percent') return `${grouped(value)}%`;
  if (field.unit === 'years') return `${grouped(value)} ${value === 1 ? 'year' : 'years'}`;
  if (field.unit === 'months') return `${grouped(value)} months`;
  if (field.unit && field.unit !== 'USD') return `${grouped(value)} ${field.unit}`;
  return grouped(value);
}

/** A calendar year (a field ending in `.year`) is never grouped: 2024, not 2,024. */
const isYearField = (fieldKey: string | null) => !!fieldKey && fieldKey.endsWith('.year');

/** A number without its unit, for the low end of a range ("2015–2024", "10–20 years"). */
export const formatBare = (value: number, fieldKey: string): string => (isYearField(fieldKey) ? String(value) : formatNumber(value, undefined));

/** One value of a field: numbers with units, yes/no, or a code's label. */
export function formatValue(value: unknown, fieldKey: string | null, vocab: RenderVocabulary): string {
  const field = fieldKey ? vocab.field(fieldKey) : undefined;
  if (value === null || value === undefined) return 'nothing';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return isYearField(fieldKey) ? String(value) : formatNumber(value, field);
  if (typeof value === 'string') return (fieldKey && vocab.codeLabel(fieldKey, value)) || value;
  return JSON.stringify(value);
}

/** "A, B or C" / "A, B and C". */
export function joinList(items: readonly string[], word: 'or' | 'and'): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${word} ${items.at(-1)}`;
}

export const fieldLabel = (key: string, vocab: RenderVocabulary): string => vocab.field(key)?.label ?? key;
