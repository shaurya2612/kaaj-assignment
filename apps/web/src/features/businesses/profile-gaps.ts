/** Which required profile questions a business hasn't answered yet, for the loan request form (D-089). */
import { isFieldAsked, isRequired } from '@lender-match/core/browser';
import type { Field } from '@/lib/api-types';

const blank = (v: unknown) => v === undefined || v === null || v === '';

/**
 * Required core profile questions with no saved answer, that apply to this deal. A deal with no
 * personal guarantor needs no guarantor answers (the completeness check skips them too).
 */
export function profileGaps(
  profileFields: readonly Field[],
  saved: Readonly<Record<string, unknown>>,
  dealValues: Readonly<Record<string, unknown>>,
): Field[] {
  const context = { ...saved, ...dealValues };
  const noGuarantor = context['deal.has_guarantor'] === false;
  return profileFields.filter(
    (f) =>
      isRequired(f) &&
      blank(saved[f.key]) &&
      !(noGuarantor && f.key.startsWith('guarantor.')) &&
      isFieldAsked(f, context),
  );
}
