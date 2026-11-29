/** The required answers a loan request still lacks, as the check sees them (D-089). */
import { checkCompleteness } from '@lender-match/core/browser';
import type { Field } from '@/lib/api-types';

/** Required core questions (profile and deal) unanswered for this request, in catalog order. */
export function missingForCheck(fields: readonly Field[], answers: Readonly<Record<string, unknown>>): Field[] {
  const { missing } = checkCompleteness(answers, fields, 'all');
  const keys = new Set(missing.map((m) => m.field));
  return fields.filter((f) => keys.has(f.key));
}
