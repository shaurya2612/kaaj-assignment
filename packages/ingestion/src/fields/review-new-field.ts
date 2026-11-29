/**
 * The check before a reviewer's new question is saved (D-039, D-055). The fixed fair-lending list
 * runs first, in code. Then one small model call, given the lender's sentence, the proposed question
 * and the closest existing questions, judges whether the question is relevant to the sentence and
 * a legitimate credit question, whether it repeats an existing one, and whether it raises a
 * fair-lending concern; it also proposes better wording. Code turns that into one verdict.
 */
import { protectedTermIn } from '@lender-match/core';
import type { ExtractionClient } from '../extraction/run-extraction';
import { nullable, obj, str } from '../extraction/schema/json-schema';

export type ProposedField = { key: string; label: string; question: string; inputType: string };
export type ExistingField = { key: string; label: string; question: string };
export type FieldReviewInput = { sentence: string; reason: string | null; field: ProposedField; candidates: ExistingField[] };
export type FieldVerdict = 'ok' | 'duplicate' | 'irrelevant' | 'fair_lending';
export type FieldReview = {
  verdict: FieldVerdict;
  reason: string;
  duplicateOf: ExistingField | null;
  suggestion: { label: string; question: string } | null;
};
export type ModelJudgement = {
  relevant: boolean;
  relevanceReason: string;
  duplicateKey: string | null;
  duplicateReason: string;
  fairLendingConcern: string | null;
  suggestedLabel: string;
  suggestedQuestion: string;
};

const INSTRUCTIONS = `You review a question that a credit reviewer wants to add to an equipment-finance application, so that a sentence from a lender's credit policy can be checked automatically.
- relevant: true only if answering the question tells you whether the applicant meets the lender's sentence, and it is a legitimate business-credit question. False for questions unrelated to the sentence or to credit (jokes, preferences, personal tastes), or that capture a different requirement. Explain briefly in relevanceReason.
- duplicateKey: the key of an existing question (from "existing") that asks the same thing, so the same answer would serve; null if none does. Explain in duplicateReason ("" if none).
- fairLendingConcern: a short reason if the question asks about or stands in for a characteristic protected under ECOA / Regulation B (race, colour, religion, national origin, sex, marital status, age, receipt of public assistance, good-faith exercise of consumer-protection rights); otherwise null. US citizenship is allowed.
- suggestedLabel / suggestedQuestion: the best short name and applicant-facing wording for a question that captures the sentence neutrally; keep the reviewer's wording if it is already good.`;

const SCHEMA = obj({
  relevant: { type: 'boolean' },
  relevanceReason: str(),
  duplicateKey: nullable(str()),
  duplicateReason: str(),
  fairLendingConcern: nullable(str()),
  suggestedLabel: str(),
  suggestedQuestion: str(),
});

/** One verdict from the fixed list and the model's judgement; the fixed list and fair lending win. */
export function verdictFrom(input: FieldReviewInput, judged: ModelJudgement | null): FieldReview {
  const term = protectedTermIn(input.field);
  const suggestion = judged ? { label: judged.suggestedLabel, question: judged.suggestedQuestion } : null;
  const base = { duplicateOf: null, suggestion };
  if (term) return { ...base, verdict: 'fair_lending', reason: `The question touches ${term}, a characteristic lenders may not decide on.` };
  if (!judged) return { ...base, verdict: 'ok', reason: '' };
  if (judged.fairLendingConcern) return { ...base, verdict: 'fair_lending', reason: judged.fairLendingConcern };
  if (!judged.relevant) return { ...base, verdict: 'irrelevant', reason: judged.relevanceReason };
  const duplicateOf = input.candidates.find((c) => c.key === judged.duplicateKey) ?? null;
  if (duplicateOf) return { ...base, verdict: 'duplicate', reason: judged.duplicateReason, duplicateOf };
  return { ...base, verdict: 'ok', reason: judged.relevanceReason };
}

export async function reviewNewField(client: ExtractionClient, model: string, input: FieldReviewInput): Promise<FieldReview> {
  if (protectedTermIn(input.field)) return verdictFrom(input, null); // no model call needed
  const res = await client.responses.create({
    model,
    instructions: INSTRUCTIONS,
    input: JSON.stringify({ sentence: input.sentence, whyNoExistingQuestion: input.reason, proposed: input.field, existing: input.candidates }),
    text: { format: { type: 'json_schema', name: 'new_field_review', schema: SCHEMA, strict: true } },
    reasoning: { effort: 'low' },
  });
  return verdictFrom(input, JSON.parse(res.output_text) as ModelJudgement);
}
