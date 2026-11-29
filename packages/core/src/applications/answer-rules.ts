/**
 * The rules every answer must meet, with the plain message shown when it doesn't (D-089). Shared by
 * the forms in the browser and by the API, so both say the same thing.
 */
import type { FieldDefinition } from '../fields/field-definition';
import { parseIsoDate } from '../matching/derive/dates';

export type AnswerRuleField = Pick<FieldDefinition, 'inputType' | 'validation'>;

const blank = (v: unknown) => v === undefined || v === null || v === '';
const amount = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

/** The lowest and highest numbers allowed. A number or amount is never negative unless a field says so. */
export function numberRange(field: AnswerRuleField, today: Date): { min: number | null; max: number | null } {
  const v = field.validation;
  const min = v?.min ?? 0;
  const relative = v?.maxFromCurrentYear;
  const max = relative !== null && relative !== undefined ? today.getUTCFullYear() + relative : (v?.max ?? null);
  return { min, max };
}

function rangeMessage(field: AnswerRuleField, min: number | null, max: number | null): string {
  const show = (n: number) => (field.inputType === 'currency' ? amount(n) : String(n));
  const what = field.inputType === 'currency' ? 'an amount' : 'a number';
  if (min !== null && max !== null) return `Enter ${what} from ${show(min)} to ${show(max)}.`;
  if (min !== null) return min === 0 ? `Enter ${what} of 0 or more.` : `Enter ${what} of at least ${show(min)}.`;
  return `Enter ${what} of at most ${show(max!)}.`;
}

function numberProblem(field: AnswerRuleField, value: unknown, today: Date): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'Enter a number.';
  if (field.validation?.integer && !Number.isInteger(value)) return 'Enter a whole number.';
  const { min, max } = numberRange(field, today);
  if ((min !== null && value < min) || (max !== null && value > max)) return rangeMessage(field, min, max);
  return null;
}

function dateProblem(value: unknown, today: Date): string | null {
  const parts = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseIsoDate(value) : null;
  if (!parts) return 'Enter a full date: day, month and year.';
  // Every date we ask about has already happened: when a business started, when a bankruptcy ended.
  if ((value as string) > today.toISOString().slice(0, 10)) return 'This date can’t be in the future.';
  return null;
}

/** What's wrong with a given answer, in plain words, or null when it's fine. Blank answers are fine here. */
export function answerProblem(field: AnswerRuleField, value: unknown, today: Date = new Date()): string | null {
  if (blank(value)) return null;
  if (field.inputType === 'number' || field.inputType === 'currency' || field.inputType === 'percent') {
    return numberProblem(field, value, today);
  }
  if (field.inputType === 'date') return dateProblem(value, today);
  if (field.inputType === 'boolean' && typeof value !== 'boolean') return 'Choose Yes or No.';
  return null;
}
