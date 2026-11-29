import { describe, expect, it } from 'vitest';
import { ancestorsAndSelf, checkTaxonomy } from '../taxonomy';

describe('taxonomy', () => {
  const nodes = [
    { code: 'transportation', parent: null },
    { code: 'trucking', parent: 'transportation' },
    { code: 'otr_trucking', parent: 'trucking' },
    { code: 'vocational_trucking', parent: 'trucking' },
  ];

  it('walks a code up to its root', () => {
    expect(ancestorsAndSelf('otr_trucking', nodes)).toEqual(['otr_trucking', 'trucking', 'transportation']);
  });

  it('accepts a valid tree', () => {
    expect(checkTaxonomy(nodes)).toEqual([]);
  });

  it('reports duplicates, unknown parents and cycles', () => {
    expect(
      checkTaxonomy([
        { code: 'a', parent: 'b' },
        { code: 'b', parent: 'a' },
        { code: 'c', parent: 'missing' },
        { code: 'c', parent: null },
      ]),
    ).toEqual(expect.arrayContaining(['duplicate code "c"', '"c" has unknown parent "missing"', 'cycle through "a"']));
  });
});
