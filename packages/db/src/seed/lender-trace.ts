/**
 * Checks a lender seed against its lender's own text (AGENTS.md "Lender policy accuracy", D-063):
 * every program, rule and clause quote must appear in it, and no quote or message may carry an
 * email address or phone number (D-023). The text is gitignored, so callers pass a reader.
 */
import type { LenderSeed } from './lender-seed';
import { normalizeText } from './trace';

export type LenderQuoteProblem = { entry: string; quote: string; reason: 'quote not found' | 'no guideline text' | 'contact details' };

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/;
const PHONE = /\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/;
export const hasContactDetails = (text: string): boolean => EMAIL.test(text) || PHONE.test(text);

/** `readText` returns the lender's text (guideline file plus the PDF's own text), or undefined if missing. */
export function lenderQuoteProblems(seed: LenderSeed, readText: (guidelineFile: string) => string | undefined): LenderQuoteProblem[] {
  const raw = readText(seed.guidelineFile);
  const text = raw === undefined ? undefined : normalizeText(raw);
  const { programs, rules, unmapped } = seed.policy;
  const quoted = [
    ...programs.map((p) => ({ entry: `program ${p.key}`, quote: p.source?.quote ?? null, message: p.description })),
    ...rules.map((r, i) => ({ entry: `rule ${i}`, quote: r.source?.quote ?? null, message: r.message })),
    ...unmapped.map((c, i) => ({ entry: `clause ${i}`, quote: c.source.quote, message: null })),
  ];
  const problems: LenderQuoteProblem[] = [];
  for (const { entry, quote, message } of quoted) {
    if (hasContactDetails(`${quote ?? ''} ${message ?? ''}`)) problems.push({ entry, quote: quote ?? '', reason: 'contact details' });
    if (quote === null) continue;
    if (text === undefined) problems.push({ entry, quote, reason: 'no guideline text' });
    else if (!text.includes(normalizeText(quote))) problems.push({ entry, quote, reason: 'quote not found' });
  }
  return problems;
}
