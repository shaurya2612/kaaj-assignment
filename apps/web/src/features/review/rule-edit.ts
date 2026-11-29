/**
 * What a reviewer can change on a rule in the inline editor, and the PATCH body for it (D-050).
 * Checks: required or preferred, and the threshold or list of codes. Pricing: the rate range.
 * Underwriter reviews: the instruction. Document lists: the documents. Tables: every row (D-058).
 * Formulas: strictness only.
 */
import type { LookupTable } from '@lender-match/core';
import type { ReviewRule } from '@/lib/api-types';
import type { Option } from '@/lib/catalog';
import { tableProblem } from './lookup-edit';

export type RuleDraft = {
  severity: 'hard' | 'soft' | null;
  numbers: number[] | null;
  codes: string[] | null;
  text: string | null;
  table: LookupTable | null;
};

const CHECKS = ['min', 'max', 'between', 'in', 'not_in', 'is_true', 'is_false', 'lookup', 'expression'];

/** The editable parts of a rule; all null means it can't be edited here. */
export function draftOf(rule: ReviewRule): RuleDraft {
  const severity = CHECKS.includes(rule.operator) ? (rule.severity as 'hard' | 'soft') : null;
  const draft: RuleDraft = { severity, numbers: null, codes: null, text: null, table: null };
  if (rule.operator === 'min' || rule.operator === 'max') draft.numbers = [rule.value];
  if (rule.operator === 'between') draft.numbers = [...rule.value];
  if (rule.operator === 'rate_adjustment') draft.numbers = [rule.value.minPct, rule.value.maxPct];
  if (rule.operator === 'in' || rule.operator === 'not_in') draft.codes = rule.value.map(String);
  if (rule.operator === 'manual') draft.text = rule.message ?? '';
  if (rule.operator === 'require_docs') draft.text = rule.value.documents.join('\n');
  if (rule.operator === 'lookup') draft.table = rule.value;
  return draft;
}

export const isEditable = (d: RuleDraft) => d.severity !== null || d.numbers !== null || d.codes !== null || d.text !== null || d.table !== null;

/** What's wrong with the draft, in words, or null when it can be saved. */
export function draftProblem(d: RuleDraft): string | null {
  if (d.numbers?.some((n) => !Number.isFinite(n))) return 'Enter a number.';
  if (d.numbers?.length === 2 && d.numbers[0]! > d.numbers[1]!) return 'The lower amount must not be more than the upper amount.';
  if (d.codes && !d.codes.length) return 'Keep at least one item in the list, or reject the policy rule.';
  if (d.text !== null && !d.text.trim()) return 'This can’t be empty.';
  if (d.table) return tableProblem(d.table);
  return null;
}

/** The PATCH body: only what the draft changes. New codes get the option label as their wording (D-043). */
export function patchFor(rule: ReviewRule, d: RuleDraft, options: Option[] = []): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  if (d.severity && d.severity !== rule.severity) patch.severity = d.severity;
  if (d.numbers) patch.value = d.numbers.length === 1 ? d.numbers[0] : d.numbers;
  if (d.numbers && rule.operator === 'rate_adjustment') patch.value = { minPct: d.numbers[0], maxPct: d.numbers[1] };
  if (d.codes) {
    const keep = new Set(d.codes);
    const terms = rule.terms.map((t) => ({ ...t, codes: t.codes.filter((c) => keep.has(c)) })).filter((t) => t.codes.length);
    const covered = new Set(terms.flatMap((t) => t.codes));
    const added = d.codes.filter((c) => !covered.has(c));
    patch.value = d.codes;
    if (rule.terms.length) {
      patch.terms = [...terms, ...added.map((c) => ({ term: options.find((o) => o.value === c)?.label ?? c, codes: [c], confidence: null }))];
    }
  }
  if (d.table) patch.value = d.table;
  if (d.text !== null && rule.operator === 'manual') patch.message = d.text.trim();
  if (d.text !== null && rule.operator === 'require_docs') {
    patch.value = { ...rule.value, documents: d.text.split('\n').map((s) => s.trim()).filter(Boolean) };
  }
  return patch;
}
