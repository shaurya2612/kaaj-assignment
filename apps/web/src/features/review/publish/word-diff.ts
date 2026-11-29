/** Which words of a sentence were removed and which were added, like a word-level git diff (D-092). */

export type WordPart = { text: string; op: 'same' | 'added' | 'removed' };

/** Longest-common-subsequence diff over words (sentences are short, so the table stays small). */
export function wordDiff(before: string, after: string): { before: WordPart[]; after: WordPart[] } {
  const a = before.split(/(\s+)/).filter(Boolean);
  const b = after.split(/(\s+)/).filter(Boolean);
  const lcs = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) lcs[i]![j] = a[i] === b[j] ? lcs[i + 1]![j + 1]! + 1 : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!);

  const left: WordPart[] = [];
  const right: WordPart[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      left.push({ text: a[i]!, op: 'same' });
      right.push({ text: b[j]!, op: 'same' });
      i++;
      j++;
    } else if (lcs[i + 1]![j]! >= lcs[i]![j + 1]!) left.push({ text: a[i++]!, op: 'removed' });
    else right.push({ text: b[j++]!, op: 'added' });
  }
  while (i < a.length) left.push({ text: a[i++]!, op: 'removed' });
  while (j < b.length) right.push({ text: b[j++]!, op: 'added' });
  return { before: merge(left), after: merge(right) };
}

/** Joins neighbouring parts with the same op, so "at least 700" isn't three highlights. */
function merge(parts: WordPart[]): WordPart[] {
  const out: WordPart[] = [];
  for (const p of parts) {
    const last = out.at(-1);
    const space = /^\s+$/.test(p.text);
    if (last && (last.op === p.op || (space && last.op !== 'same'))) last.text += p.text;
    else out.push({ ...p });
  }
  return out;
}
