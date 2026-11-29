/**
 * Searching a draft's policy rules (D-095): a rule matches when every word typed appears in what
 * the reviewer reads about it — its wording, the sentence from the policy, its question, its program.
 */
import { renderRule, ruleSentence } from '@lender-match/core/browser';
import type { ReviewRule } from '@/lib/api-types';
import type { Catalog } from '@/lib/catalog';

const words = (query: string) => query.toLowerCase().split(/\s+/).filter(Boolean);

/** Everything a reviewer could recognise a rule by, in one lower-case string. */
export function searchText(rule: ReviewRule, catalog: Catalog, programName: string | null): string {
  const field = rule.field ? catalog.field(rule.field) : undefined;
  return [
    renderRule(rule, catalog.vocab, programName),
    ruleSentence(rule, catalog.vocab),
    rule.source?.quote,
    rule.reviewerSource,
    field?.label,
    field?.question,
    rule.message,
  ]
    .filter(Boolean)
    .join(' \n ')
    .toLowerCase();
}

export function matchesSearch(rule: ReviewRule, query: string, catalog: Catalog, programName: string | null): boolean {
  const wanted = words(query);
  if (!wanted.length) return true;
  const text = searchText(rule, catalog, programName);
  return wanted.every((w) => text.includes(w));
}
