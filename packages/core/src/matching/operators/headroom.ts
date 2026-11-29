/** Normalizes headroom margins onto [0, 1] for fit scoring (D-079). */
import type { FieldDefinition } from '../../fields/field-definition';

const SCORE_FIELDS = new Set(['guarantor.fico', 'credit.paynet']);

export const clamp01 = (n: number): number => Math.max(0, Math.min(1, n));

function scaleFor(limit: number, fieldKey: string, field?: FieldDefinition): number {
  if (SCORE_FIELDS.has(fieldKey)) return 100;
  if (field?.unit === 'years') return 5;
  if (field?.unit === 'ratio') return 1;
  return Math.max(Math.abs(limit), 1);
}

/** Normalized margin above a minimum threshold. */
export function minHeadroom(actual: number, min: number, fieldKey: string, field?: FieldDefinition): number {
  return clamp01((actual - min) / scaleFor(min, fieldKey, field));
}

/** Normalized margin below a maximum limit. */
export function maxHeadroom(actual: number, max: number, fieldKey: string, field?: FieldDefinition): number {
  return clamp01((max - actual) / scaleFor(max, fieldKey, field));
}

/** Normalized margin inside an inclusive [lo, hi] interval (weakest side). */
export function betweenHeadroom(
  actual: number,
  lo: number,
  hi: number,
  fieldKey: string,
  field?: FieldDefinition,
): number {
  return Math.min(minHeadroom(actual, lo, fieldKey, field), maxHeadroom(actual, hi, fieldKey, field));
}
