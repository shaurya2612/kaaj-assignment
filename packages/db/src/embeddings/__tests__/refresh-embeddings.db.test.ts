import { EMBEDDING_DIMENSIONS, EMBEDDING_MODEL, type Embedder } from '@lender-match/core';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { useTestDb } from '../../../test/helpers';
import { equipmentTypes, fieldDefinitions, industries, taxonomyTerms } from '../../schema';
import { loadStartingData, seedStartingData } from '../../seed';
import { currentTargets, refreshEmbeddings } from '../refresh-embeddings';

/** Records what it was asked to embed; returns a constant vector. */
const fakeEmbedder = (model = EMBEDDING_MODEL) => {
  const seen: string[] = [];
  const embedder: Embedder = { model, embed: async (texts) => (seen.push(...texts), texts.map(() => Array(EMBEDDING_DIMENSIONS).fill(0.01))) };
  return { embedder, seen };
};

describe('refreshEmbeddings', () => {
  const db = useTestDb();
  beforeEach(async () => {
    await seedStartingData(db, loadStartingData());
  });

  it('finds nothing stale right after seeding: the committed vectors match the database text', async () => {
    const { embedder, seen } = fakeEmbedder();
    expect(await refreshEmbeddings(db, embedder)).toBe(0);
    expect(seen).toEqual([]);
  });

  it('re-embeds a code whose label changes, and only that code', async () => {
    await db.update(industries).set({ label: 'Cannabis and hemp' }).where(eq(industries.code, 'cannabis'));
    const { embedder, seen } = fakeEmbedder();
    expect(await refreshEmbeddings(db, embedder)).toBe(1);
    expect(seen[0]).toContain('Cannabis and hemp');
  });

  it('re-embeds a code when a reviewer adds a synonym (D-037)', async () => {
    await db.insert(taxonomyTerms).values({ kind: 'equipment', term: 'Skid steer', termNormalized: 'skid steer', equipmentCode: 'construction_equipment_light', source: 'reviewer' });
    const { embedder, seen } = fakeEmbedder();
    expect(await refreshEmbeddings(db, embedder)).toBe(1);
    expect(seen[0]).toContain('Skid steer');
  });

  it('embeds new codes and fields created in review', async () => {
    await db.insert(equipmentTypes).values({ code: 'excavator', label: 'Excavator', parentCode: 'construction_equipment' });
    await db.insert(fieldDefinitions).values({ key: 'equipment.mileage', label: 'Mileage', question: 'Mileage?', inputType: 'number', tier: 'extended', scope: 'deal' });
    const { embedder } = fakeEmbedder();
    expect(await refreshEmbeddings(db, embedder)).toBe(2);
    expect((await currentTargets(db)).every((t) => t.stored.hasEmbedding)).toBe(true);
  });

  it('re-embeds everything when the model changes, so vectors from two models never mix', async () => {
    const total = (await currentTargets(db)).length;
    expect(await refreshEmbeddings(db, fakeEmbedder('another-model').embedder)).toBe(total);
  });
});
