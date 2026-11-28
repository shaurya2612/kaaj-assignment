import { describe, expect, it } from 'vitest';
import { mergeByRank } from '../vector-sql';

describe('mergeByRank', () => {
  it('puts an item ranked high in either list first, and keeps each item once', () => {
    const merged = mergeByRank([['a', 'b', 'c'], ['c', 'a', 'd']], (x) => x);
    expect(merged).toEqual(['a', 'c', 'b', 'd']);
  });

  it('returns an empty list for no input', () => {
    expect(mergeByRank<string>([], (x) => x)).toEqual([]);
  });
});
