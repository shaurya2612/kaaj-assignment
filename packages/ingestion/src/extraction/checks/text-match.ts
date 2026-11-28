/**
 * Text comparison shared by the quote and coverage checks (D-007): both sides are reduced to the same
 * words (lowercase, dashes and quotes unified, thousands separators dropped, surrounding punctuation
 * stripped), so a quote matches its page whatever the spacing or line breaks.
 */

export function words(text: string): string[] {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/[‐-―−]/g, '-')
    .split(/[^a-z0-9.%$+-]+/)
    .map((w) => w.replace(/^[.+-]+(?=\D)|[.-]+$/g, ''))
    .filter(Boolean);
}

/** Words joined with single spaces and padded, so `includes` only matches whole words. */
export const wordString = (text: string): string => ` ${words(text).join(' ')} `;

/** True when `part` appears in `whole` as a run of whole words. */
export const containsWords = (whole: string, part: string): boolean => words(part).length > 0 && wordString(whole).includes(wordString(part));

/** The share of `part`'s words that also appear in `whole`, counting repeats (0–1). */
export function wordOverlap(part: readonly string[], whole: readonly string[]): number {
  if (!part.length) return 0;
  const left = new Map<string, number>();
  for (const w of whole) left.set(w, (left.get(w) ?? 0) + 1);
  let found = 0;
  for (const w of part) {
    const n = left.get(w) ?? 0;
    if (n > 0) {
      found++;
      left.set(w, n - 1);
    }
  }
  return found / part.length;
}

/** The length of the longest run of consecutive words the two lists share. */
export function commonRun(a: readonly string[], b: readonly string[]): number {
  let best = 0;
  let prev = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const row = new Array<number>(b.length + 1).fill(0);
    for (let j = 1; j <= b.length; j++) {
      if (a[i - 1] === b[j - 1]) best = Math.max(best, (row[j] = prev[j - 1]! + 1));
    }
    prev = row;
  }
  return best;
}
