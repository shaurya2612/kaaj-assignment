import { describe, expect, it } from 'vitest';
import { DIFF } from '../../../../test/diff';
import { changeCount, listWords } from '../change-words';

describe('listWords', () => {
  it('joins parts the way a sentence would', () => {
    expect(listWords([])).toBe('');
    expect(listWords(['a'])).toBe('a');
    expect(listWords(['a', 'b', 'c'])).toBe('a, b and c');
  });
});

describe('changeCount', () => {
  it('counts every added, removed and changed program and rule, not the unchanged ones', () => {
    expect(changeCount(DIFF)).toBe(5);
  });
});
