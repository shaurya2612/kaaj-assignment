/** Which extra questions to offer, in what order, and why (D-031, D-080, step 6 of the business portal). */
import type { Field } from '@/lib/api-types';
import type { RankedFormField } from '@/lib/business-api-types';
import type { NextQuestionItem } from '@/lib/underwriting-api-types';

/** One question to offer, with the plain reason it's worth answering. */
export type OfferedQuestion = { field: Field; note: string };

const answered = (answers: Readonly<Record<string, unknown>>, key: string) => {
  const v = answers[key];
  return v !== undefined && v !== null && v !== '';
};

const lenders = (n: number) => `${n} ${n === 1 ? 'lender' : 'lenders'}`;

/**
 * Before any results: unanswered extended questions that published lenders check, most decisive
 * first (D-031's ranking, served by `GET /form-fields?ranked=true`).
 */
export function questionsByImpact(ranked: readonly RankedFormField[], answers: Readonly<Record<string, unknown>>): OfferedQuestion[] {
  return ranked
    .filter((f) => f.tier === 'extended' && (f.lendersChecked ?? 0) > 0 && !answered(answers, f.key))
    .sort((a, b) => (b.impactScore ?? 0) - (a.impactScore ?? 0) || (b.hardRules ?? 0) - (a.hardRules ?? 0))
    .map((f) => ({ field: f, note: `Checked by ${lenders(f.lendersChecked ?? 0)}` }));
}

/**
 * After a check: the questions ranked by how many lenders' answers they could change for this loan
 * request (`nextQuestions`). Without any, falls back to the impact ranking.
 */
export function questionsForRequest(
  next: readonly NextQuestionItem[],
  ranked: readonly RankedFormField[],
  answers: Readonly<Record<string, unknown>>,
): OfferedQuestion[] {
  const fromResults = next
    .filter((q) => q.definition && !answered(answers, q.field))
    .map((q) => ({ field: q.definition!, note: q.reason }));
  return fromResults.length ? fromResults : questionsByImpact(ranked, answers);
}

/** Only the answers actually given, so a skipped question isn't saved as blank. */
export function givenAnswers(values: Readonly<Record<string, unknown>>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined && v !== null && v !== ''));
}
