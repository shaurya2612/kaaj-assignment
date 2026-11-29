import { validateFieldValues } from '@lender-match/core';
import { createBusinessRepo, createCatalogRepo, loadStartingData, readLenderSeeds, seedLenders, seedStartingData } from '@lender-match/db';
import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../../../db/test/helpers';
import { DEMO_BUSINESSES } from '../demo-businesses';
import { seedDemoBusinesses } from '../seed-demo';

const count = (byLender: Record<string, string>, status: string) => Object.values(byLender).filter((s) => s === status).length;

describe('seedDemoBusinesses', () => {
  const db = useTestDb();

  it('checks each demo business against the seed lenders and gives the three stories, once', async () => {
    await seedStartingData(db, loadStartingData());
    await seedLenders(db, readLenderSeeds());

    const first = await seedDemoBusinesses(db);
    const byName = Object.fromEntries(first.map((r) => [r.name, r.outcome === 'created' ? r.byLender : {}]));

    // Eligible at several lenders; Advantage+ caps the amount at $75,000.
    expect(count(byName['Rivera Excavation']!, 'eligible')).toBe(4);
    expect(byName['Rivera Excavation']!['advantage-financing']).toBe('ineligible');
    // No PayNet score: the lenders that require one need more information.
    expect(byName['Cedar Landscaping']).toMatchObject({ 'apex-commercial-capital': 'needs_info', 'falcon-equipment-finance': 'needs_info' });
    // FICO 600: not eligible, except Citizens' full-financials tier, which sets no credit-score minimum.
    expect(count(byName['Harbor Auto Repair']!, 'ineligible')).toBe(4);
    expect(byName['Harbor Auto Repair']!['citizens-bank']).toBe('eligible');

    const again = await seedDemoBusinesses(db);
    expect(again.map((r) => r.outcome)).toEqual(['exists', 'exists', 'exists']);
    expect(await createBusinessRepo(db).list()).toHaveLength(3);
  });

  it('uses only answers the forms and the API would accept', async () => {
    await seedStartingData(db, loadStartingData());
    await seedLenders(db, readLenderSeeds());
    const catalog = createCatalogRepo(db);
    const [fields, taxonomy] = await Promise.all([catalog.listFormFields(), catalog.taxonomy()]);
    for (const demo of DEMO_BUSINESSES) {
      const checked = validateFieldValues({ ...demo.profile, ...demo.deal }, { fields, taxonomy });
      expect(checked.problems, demo.name).toEqual([]);
    }
  });
});
