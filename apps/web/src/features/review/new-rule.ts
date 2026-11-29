/**
 * Turning an unmapped sentence into a requirement (D-038, D-050): on a question the system already
 * asks, or on a new one the reviewer adds. New questions are extended fields, asked only when a
 * lender needs them (D-012), and remember the document that introduced them.
 */
import type { RenderVocabulary } from '@lender-match/core/browser';
import type { Rule } from '@lender-match/core';
import type { Clause, Field } from '@/lib/api-types';

export type Check = 'min' | 'max' | 'is_true' | 'is_false' | 'in' | 'not_in';
export type NewFieldForm = { label: string; question: string; inputType: 'number' | 'currency' | 'boolean'; group: Group };
export type NewRuleForm = {
  /** An existing field's key, or null for a new question. */
  fieldKey: string | null;
  newField: NewFieldForm;
  check: Check | null;
  number: number;
  codes: string[];
  severity: 'hard' | 'soft';
  program: string | null;
  /** Where the rule comes from, when the reviewer adds it without a sentence from the PDF (D-059). */
  reviewerSource: string;
};

export const GROUPS = { business: 'The business', guarantor: 'The guarantor', credit: 'Credit history', loan: 'The loan', equipment: 'The equipment' } as const;
export type Group = keyof typeof GROUPS;

export const CHECK_WORDS: Record<Check, string> = {
  min: 'is at least',
  max: 'is at most',
  is_true: 'must be Yes',
  is_false: 'must be No',
  in: 'is one of',
  not_in: 'is none of',
};

/** The checks that make sense for an answer type. */
export function checksFor(inputType: Field['inputType'] | undefined): Check[] {
  if (inputType === 'number' || inputType === 'currency' || inputType === 'percent') return ['min', 'max'];
  if (inputType === 'boolean') return ['is_true', 'is_false'];
  if (inputType === 'select') return ['in', 'not_in'];
  return [];
}

/** "Years licensed" about the business → `business.years_licensed`. */
export const newFieldKey = (group: Group, label: string) =>
  `${group}.${label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^[^a-z]+|_+$/g, '')}`;

export function fieldFromForm(f: NewFieldForm, documentId: string | null) {
  return {
    key: newFieldKey(f.group, f.label),
    label: f.label.trim(),
    question: f.question.trim(),
    inputType: f.inputType,
    unit: f.inputType === 'currency' ? 'USD' : null,
    tier: 'extended',
    scope: f.group === 'business' || f.group === 'guarantor' || f.group === 'credit' ? 'profile' : 'deal',
    createdFromDocumentId: documentId,
  };
}

export function ruleFromForm(form: NewRuleForm, clause: Clause | null) {
  const fieldKey = form.fieldKey ?? newFieldKey(form.newField.group, form.newField.label);
  const value = form.check === 'min' || form.check === 'max' ? form.number : form.check === 'in' || form.check === 'not_in' ? form.codes : null;
  return { operator: form.check, field: fieldKey, value, severity: form.severity, program: form.program, source: clause?.source ?? null };
}

/** What's missing, in words, or null when the requirement can be added. */
/** `needsSource`: the rule has no sentence from the PDF, so the reviewer must say where it comes from. */
export function formProblem(form: NewRuleForm, fields: Field[], needsSource = false): string | null {
  if (needsSource && !form.reviewerSource.trim()) return 'Say where this rule comes from.';
  if (form.fieldKey === null) {
    const { label, question, group } = form.newField;
    if (!label.trim() || !question.trim()) return 'Give the new question a short name and the wording to ask it.';
    if (!/[a-z]/i.test(label)) return 'The name needs at least one letter.';
    if (fields.some((f) => f.key === newFieldKey(group, label) || f.label.toLowerCase() === label.trim().toLowerCase())) {
      return 'A question with this name already exists. Pick it from the list instead.';
    }
  }
  if (!form.check) return 'Choose what the answer must be.';
  if ((form.check === 'min' || form.check === 'max') && !Number.isFinite(form.number)) return 'Enter a number.';
  if ((form.check === 'in' || form.check === 'not_in') && !form.codes.length) return 'Choose at least one item.';
  return null;
}

/** How the amount box is labelled for the chosen question. */
export function amountLabel(field: Pick<Field, 'inputType' | 'unit'> | undefined): string {
  if (field?.inputType === 'currency') return 'Amount ($)';
  if (field?.inputType === 'percent' || field?.unit === 'ratio') return 'Percent';
  if (field?.unit === 'years') return 'Years';
  if (field?.unit === 'months') return 'Months';
  return 'Number';
}

/** The policy rule as it will be added, with a vocabulary that knows a new question, or null until complete. */
export function previewOf(form: NewRuleForm, clause: Clause | null, vocab: RenderVocabulary): { rule: Rule; vocab: RenderVocabulary } | null {
  if (form.fieldKey === null && !form.newField.label.trim()) return null;
  if (!form.check ||((form.check === 'min' || form.check === 'max') && !Number.isFinite(form.number))) return null;
  if ((form.check === 'in' || form.check === 'not_in') && !form.codes.length) return null;
  const rule = { ...ruleFromForm(form, clause), appliesWhen: null } as unknown as Rule;
  const { label, inputType } = form.newField;
  const withNew: RenderVocabulary = {
    field: (key) => vocab.field(key) ?? (form.fieldKey === null ? { label: label.trim(), inputType, unit: inputType === 'currency' ? 'USD' : null } : undefined),
    codeLabel: vocab.codeLabel,
  };
  return { rule, vocab: withNew };
}
