/**
 * Finds page text that nothing in the extraction quotes (D-047), so a dropped requirement shows up in
 * review. Each line is covered when a quote on its page contains it or shares a long run of its words, or,
 * for a table row (mostly numbers, or numbers with words like "over" and "months"), when every number
 * in it is used by a rule or program note.
 * Headings (short lines with no numbers or requirement words) are skipped. Consecutive uncovered lines
 * form one passage.
 */
import type { Policy, UnmappedClause } from '@lender-match/core';
import { logicNumbers, quoteReadings } from './number-check';
import type { PageText } from './quote-check';
import { commonRun, containsWords, words } from './text-match';

export type UncoveredText = { page: number; text: string };

/** A quote covers a line when they share a run of at least 3 words, and 60% of the line's words. */
const MIN_RUN = 3;
const LINE_SHARE = 0.6;
const HEADING_WORDS = 6;
/** Words that table cells use around numbers ("Over 12", "Not offered", "36 months"). */
const TABLE_WORDS = new Set(['over', 'under', 'up', 'to', 'and', 'above', 'below', 'or', 'more', 'less', 'not', 'offered', 'n/a', 'na', 'months', 'years', 'yrs', 'mo', '-', '+']);

const isNumberWord = (w: string) => /\d/.test(w) && !/^(19|20)\d\d$/.test(w);
const REQUIREMENT_WORDS = new Set(['no', 'not', 'only', 'must', 'never', 'cannot', 'required']);

/** A short line with no numbers, no closing full stop and no requirement words, like "Credit Standards". */
const isHeading = (line: string, lineWords: string[], numberCount: number) =>
  numberCount === 0 && lineWords.length <= HEADING_WORDS && !/[.;]\s*$/.test(line) && !lineWords.some((w) => REQUIREMENT_WORDS.has(w));

const programNotes = (policy: Policy): string[] =>
  policy.programs.flatMap((p) => [p.rateNote, p.description]).filter((t): t is string => !!t);

function usedNumbers(policy: Policy): Set<number> {
  const notes = programNotes(policy);
  const fromRules = policy.rules.flatMap((r) => [...logicNumbers(r.value), ...logicNumbers(r.appliesWhen)]);
  return new Set([...fromRules, ...notes.flatMap(quoteReadings)].map((n) => Math.round(n * 1e6) / 1e6));
}

function quotesByPage(policy: Policy): Map<number, string[]> {
  const sources = [...policy.rules.map((r) => r.source), ...policy.programs.map((p) => p.source), ...policy.unmapped.map((u) => u.source)];
  const byPage = new Map<number, string[]>();
  for (const s of sources) if (s) byPage.set(s.page, [...(byPage.get(s.page) ?? []), s.quote]);
  return byPage;
}

/** A quote covers a line when either contains the other, or they share a long enough run of words. */
const quoteCovers = (quote: string, line: string, lineWords: string[]) =>
  containsWords(quote, line) || containsWords(line, quote) || commonRun(lineWords, words(quote)) >= Math.max(MIN_RUN, Math.ceil(lineWords.length * LINE_SHARE));

/** `fragment` is a wrapped line too short to judge alone: it joins the passage it continues. */
function classifyLine(line: string, quotes: readonly string[], numbers: ReadonlySet<number>): 'covered' | 'uncovered' | 'fragment' {
  const lineWords = words(line);
  if (lineWords.length < 2) return 'fragment';
  const numberWords = lineWords.filter(isNumberWord);
  if (isHeading(line, lineWords, numberWords.length)) return 'covered';
  if (quotes.some((q) => quoteCovers(q, line, lineWords))) return 'covered';
  const tableRow = numberWords.length * 2 >= lineWords.length || lineWords.every((w) => isNumberWord(w) || TABLE_WORDS.has(w));
  if (!numberWords.length || !tableRow) return 'uncovered';
  const lineNumbers = [...line.replace(/(\d),(?=\d{3}\b)/g, '$1').matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
  return lineNumbers.every((n) => numbers.has(Math.round(n * 1e6) / 1e6)) ? 'covered' : 'uncovered';
}

export function uncoveredText(policy: Policy, pages: readonly PageText[]): UncoveredText[] {
  const numbers = usedNumbers(policy);
  const quotes = quotesByPage(policy);
  const notes = programNotes(policy); // base rates and descriptions may sit on any page
  const out: UncoveredText[] = [];
  for (const { page, text } of pages) {
    let run: string[] = [];
    const flush = () => {
      if (run.length) out.push({ page, text: run.join(' ') });
      run = [];
    };
    const pageQuotes = [...(quotes.get(page) ?? []), ...notes];
    for (const line of text.split('\n')) {
      const kind = classifyLine(line, pageQuotes, numbers);
      if (kind === 'uncovered' || (kind === 'fragment' && run.length && line.trim())) run.push(line.trim());
      else if (kind === 'covered') flush();
    }
    flush();
  }
  return out;
}

/** Uncovered passages as clauses for review. They don't block publishing (D-047). */
export const uncoveredClauses = (passages: readonly UncoveredText[]): UnmappedClause[] =>
  passages.map(({ page, text }) => ({
    source: { page, quote: text },
    reason: 'Nothing in the extraction quotes this text. Check that no requirement was missed.',
    category: 'uncovered',
    kind: null,
    term: null,
    candidatesConsidered: [],
    fairLendingConcern: null,
  }));
