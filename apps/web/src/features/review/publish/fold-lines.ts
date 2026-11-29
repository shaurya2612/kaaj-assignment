/**
 * Which lines of a section to show (D-096). "Whole policy" shows every line. "Changes" folds each run
 * of unchanged rules into one "··· N unchanged rules" row, like the context folds in a git diff, unless
 * the reviewer opened it.
 */
import type { DiffLine } from './document-lines';

export type DocMode = 'changes' | 'whole';
export type ShownItem = { type: 'line'; line: DiffLine; index: number } | { type: 'fold'; start: number; count: number };

export function shownItems(lines: readonly DiffLine[], mode: DocMode, opened: ReadonlySet<number>): ShownItem[] {
  const items: ShownItem[] = [];
  let i = 0;
  while (i < lines.length) {
    if (mode === 'whole' || lines[i]!.kind !== 'same') {
      items.push({ type: 'line', line: lines[i]!, index: i });
      i++;
      continue;
    }
    const start = i;
    while (i < lines.length && lines[i]!.kind === 'same') i++;
    if (opened.has(start)) for (let j = start; j < i; j++) items.push({ type: 'line', line: lines[j]!, index: j });
    else items.push({ type: 'fold', start, count: i - start });
  }
  return items;
}
