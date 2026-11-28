import { beforeEach, describe, expect, it } from 'vitest';
import { seedVectorEmbedder, useTestDb } from '../../../test/helpers';
import { loadStartingData, seedStartingData } from '../../seed';
import { searchTaxonomy } from '../search-taxonomy';

describe('searchTaxonomy', () => {
  const db = useTestDb();
  beforeEach(async () => {
    await seedStartingData(db, loadStartingData());
  });

  it('ranks an exact synonym first, ignoring case, with the wording that matched', async () => {
    const embedder = seedVectorEmbedder({ msbs: 'industry:gambling' }); // meaning search deliberately points elsewhere
    const [res] = await searchTaxonomy(db, embedder, [{ kind: 'industry', term: 'msbs' }]);
    const matches = res!.matches;
    expect(matches[0]).toMatchObject({ kind: 'industry', code: 'money_services', matchedTerm: 'MSBs', exact: true, score: 1 });
    expect(matches[1]).toMatchObject({ code: 'gambling', exact: false });
  });

  it('finds codes by meaning when no wording matches, with the closest first', async () => {
    const embedder = seedVectorEmbedder({ 'pot dispensary': 'industry:cannabis' });
    const [res] = await searchTaxonomy(db, embedder, [{ kind: 'industry', term: 'pot dispensary' }]);
    expect(res!.matches[0]).toMatchObject({ code: 'cannabis', exact: false, matchedTerm: null });
    expect(res!.matches[0]!.score).toBeGreaterThan(0.99);
  });

  it('searches both taxonomies for kind "any", labelling each match', async () => {
    const embedder = seedVectorEmbedder({ 'Fad Medical': 'equipment:fad_medical' });
    const [res] = await searchTaxonomy(db, embedder, [{ kind: 'any', term: 'Fad Medical' }]);
    expect(res!.matches[0]).toMatchObject({ kind: 'equipment', code: 'fad_medical', exact: true });
    expect(new Set(res!.matches.map((m) => m.kind))).toEqual(new Set(['industry', 'equipment']));
  });

  it('keeps results in query order, never lists a code twice, and respects the limit', async () => {
    const embedder = seedVectorEmbedder({ Semi: 'equipment:class_8_truck', Cannabis: 'industry:cannabis' });
    const res = await searchTaxonomy(db, embedder, [{ kind: 'equipment', term: 'Semi' }, { kind: 'industry', term: 'Cannabis' }], 5);
    expect(res.map((r) => r.matches[0]?.code)).toEqual(['class_8_truck', 'cannabis']);
    for (const r of res) {
      expect(r.matches.length).toBeLessThanOrEqual(5);
      expect(new Set(r.matches.map((m) => m.code)).size).toBe(r.matches.length);
    }
  });

  it('returns nothing for no queries, without calling the embedder', async () => {
    expect(await searchTaxonomy(db, seedVectorEmbedder({}), [])).toEqual([]);
  });
});
