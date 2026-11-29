import { describe, expect, it } from 'vitest';
import type { DiffLine } from '../document-lines';
import { shownItems } from '../fold-lines';

const line = (kind: 'same' | 'added' | 'removed'): DiffLine => ({ kind, rule: {} as never });
const lines = [line('same'), line('same'), line('added'), line('same'), line('removed')];
const shape = (items: ReturnType<typeof shownItems>) => items.map((i) => (i.type === 'fold' ? `fold ${i.count}` : i.line.kind));

describe('shownItems', () => {
  it('folds each run of unchanged rules when showing changes', () => {
    expect(shape(shownItems(lines, 'changes', new Set()))).toEqual(['fold 2', 'added', 'fold 1', 'removed']);
  });

  it('opens a fold the reviewer asked to see', () => {
    expect(shape(shownItems(lines, 'changes', new Set([0])))).toEqual(['same', 'same', 'added', 'fold 1', 'removed']);
  });

  it('shows every line for the whole policy', () => {
    expect(shape(shownItems(lines, 'whole', new Set()))).toEqual(['same', 'same', 'added', 'same', 'removed']);
  });
});
