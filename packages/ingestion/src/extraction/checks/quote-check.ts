/**
 * Each rule's quote must be in the text of its cited page (D-007). Table text can come out of the PDF
 * in a different order, so a quote whose words are almost all on the page also counts as found. A quote
 * found only on another page, or nowhere, gets a flag: the rule may be invented or misattributed.
 */
import type { Policy, RuleFlag, SourceRef } from '@lender-match/core';
import type { PageText } from '../../pdf';
import { containsWords, wordOverlap, words } from './text-match';

export type { PageText };
export type QuoteLocation = { status: 'found' | 'other_page' | 'missing'; page: number | null };

/** The share of a quote's words that must be on the page for a loose match. */
export const LOOSE_MATCH = 0.9;

const onPage = (quote: string, text: string) => containsWords(text, quote) || wordOverlap(words(quote), words(text)) >= LOOSE_MATCH;

export function locateQuote(source: SourceRef, pages: readonly PageText[]): QuoteLocation {
  const cited = pages.find((p) => p.page === source.page);
  if (cited && onPage(source.quote, cited.text)) return { status: 'found', page: source.page };
  const other = pages.find((p) => p.page !== source.page && onPage(source.quote, p.text));
  return other ? { status: 'other_page', page: other.page } : { status: 'missing', page: null };
}

export function quoteFlags(source: SourceRef | null, pages: readonly PageText[]): RuleFlag[] {
  if (!source) return [{ code: 'no_source', message: 'The rule has no quote from the document.' }];
  const at = locateQuote(source, pages);
  if (at.status === 'other_page') {
    return [{ code: 'quote_wrong_page', message: `The quote is on page ${at.page}, not page ${source.page}.` }];
  }
  if (at.status === 'missing') {
    return [{ code: 'quote_not_found', message: `The quote isn't in the text of page ${source.page} or any other page.` }];
  }
  return [];
}

export const quoteCheck = (policy: Policy, pages: readonly PageText[]): RuleFlag[][] =>
  policy.rules.map((rule) => quoteFlags(rule.source, pages));
