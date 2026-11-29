/** Checks a whole form before it's saved: required questions answered, and every answer valid (D-089). */
import type { FieldDefinition } from '../fields/field-definition';
import { OPTIONAL_CORE_FIELDS } from '../matching/optional-fields';
import { isFieldAsked } from '../matching/in-play';
import { answerProblem } from './answer-rules';

export const REQUIRED_MESSAGE = 'Answer this question.';

const blank = (v: unknown) => v === undefined || v === null || v === '';

/** Whether a question must be answered: a core question that applies, unless it's optional by design (D-080). */
export function isRequired(field: Pick<FieldDefinition, 'key' | 'tier'>): boolean {
  return field.tier === 'core' && !OPTIONAL_CORE_FIELDS.has(field.key);
}

/**
 * Field key → plain problem, for the questions shown with these values. With `requireCore`, an
 * unanswered required question is a problem too; questions hidden by their show-condition never are.
 */
export function formProblems(
  fields: readonly FieldDefinition[],
  values: Readonly<Record<string, unknown>>,
  options: { requireCore?: boolean; today?: Date; saved?: Readonly<Record<string, unknown>> } = {},
): Record<string, string> {
  const context = { ...(options.saved ?? {}), ...values };
  const problems: Record<string, string> = {};
  for (const field of fields) {
    if (!isFieldAsked(field, context)) continue;
    const value = values[field.key];
    if (blank(value)) {
      if (options.requireCore && isRequired(field)) problems[field.key] = REQUIRED_MESSAGE;
      continue;
    }
    const problem = answerProblem(field, value, options.today);
    if (problem) problems[field.key] = problem;
  }
  return problems;
}
