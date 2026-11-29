/** Word overlap between extracted page text and the hand-made guideline text, for review. */

export type PageComparison = { page: number; recall: number; precision: number; missing: string[] };

const words = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/[|*#•–—]/g, ' ')
    .split(/[^a-z0-9$%+.,'/&()-]+/)
    .map((w) => w.replace(/^[.,()]+|[.,()]+$/g, ''))
    .filter((w) => w.length > 0);

/** Splits a guideline file into pages on its `---- Page N ----` markers. */
export function guidelinePages(markdown: string): Map<number, string> {
  const pages = new Map<number, string>();
  const parts = markdown.split(/^---- Page (\d+) ----$/m);
  for (let i = 1; i < parts.length; i += 2) pages.set(Number(parts[i]), parts[i + 1] ?? '');
  return pages;
}

/**
 * Recall: share of the guideline's words found in the extracted text (did we lose content?).
 * Precision: share of extracted words found in the guideline (did we pick up noise?).
 * Words are compared as multisets, so a repeated word must appear as often to count.
 */
export function comparePage(page: number, extracted: string, guideline: string): PageComparison {
  const count = (list: string[]) => list.reduce((m, w) => m.set(w, (m.get(w) ?? 0) + 1), new Map<string, number>());
  const got = count(words(extracted));
  const want = count(words(guideline));
  const overlap = [...want].reduce((n, [w, c]) => n + Math.min(c, got.get(w) ?? 0), 0);
  const total = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
  const missing = [...want].filter(([w, c]) => (got.get(w) ?? 0) < c).map(([w]) => w);
  return {
    page,
    recall: total(want) ? overlap / total(want) : 1,
    precision: total(got) ? overlap / total(got) : 1,
    missing,
  };
}
