/**
 * Checks that every quoted source in the starting data really appears in its guideline file
 * (AGENTS.md "Lender policy accuracy"). The guideline files are gitignored, so callers pass a
 * reader and skip the check when the files aren't on this machine.
 */
import type { SourceQuote, StartingData } from './starting-data';

/** Case-insensitive, and blind to runs of spaces, tabs, newlines and table pipes' padding. */
export const normalizeText = (text: string): string => text.toLowerCase().replace(/\s+/g, ' ').trim();

export type UntracedQuote = { entry: string; source: SourceQuote; reason: string };

/**
 * Quotes that can't be found. `readGuideline` returns a file's text, or undefined if it doesn't
 * exist.
 */
export function untracedQuotes(
  data: StartingData,
  readGuideline: (file: string) => string | undefined,
): UntracedQuote[] {
  const cache = new Map<string, string | undefined>();
  const textOf = (file: string) => {
    if (!cache.has(file)) {
      const raw = readGuideline(file);
      cache.set(file, raw === undefined ? undefined : normalizeText(raw));
    }
    return cache.get(file);
  };

  const entries = [
    ...data.fields.map((f) => ({ entry: `field ${f.value.key}`, sources: f.sources })),
    ...data.industries.map((n) => ({ entry: `industry ${n.value.code}`, sources: n.sources })),
    ...data.equipmentTypes.map((n) => ({ entry: `equipment ${n.value.code}`, sources: n.sources })),
  ];
  const out: UntracedQuote[] = [];
  for (const { entry, sources } of entries) {
    for (const source of sources) {
      const text = textOf(source.file);
      if (text === undefined) out.push({ entry, source, reason: 'no such guideline file' });
      else if (!text.includes(normalizeText(source.quote))) out.push({ entry, source, reason: 'quote not found' });
    }
  }
  return out;
}
