/**
 * Loads the reviewed lender policies (D-063): adds the extended questions they introduced, then
 * publishes each policy as its lender's current version. A lender whose published policy already
 * matches its seed (ignoring text the seed leaves out) is left alone, so seeding twice changes nothing.
 */
import { Policy, stableJson } from '@lender-match/core';
import type { Database } from '../client';
import { createCatalogRepo } from '../repos/catalog-repo';
import { createLenderRepo } from '../repos/lender-repo';
import { loadVersion, publishVersion, toPortablePolicy } from '../repos/versions';
import { type LenderSeed, seedPolicyOf } from './lender-seed';
import { saveSeedVersion } from './save-seed-version';

export type LenderSeedResult = { slug: string; outcome: 'published' | 'unchanged'; fieldsAdded: number };

export async function seedLenders(db: Database, seeds: LenderSeed[]): Promise<LenderSeedResult[]> {
  const catalog = createCatalogRepo(db);
  const lenders = createLenderRepo(db);
  const results: LenderSeedResult[] = [];
  for (const seed of seeds) {
    const known = new Set((await catalog.allFields()).map((f) => f.key));
    const missing = seed.fields.filter((f) => !known.has(f.key));
    for (const field of missing) await catalog.createField(field);

    const lender = await lenders.ensure(seed.policy.lender);
    const publishedId = await lenders.publishedVersionId(lender.id);
    // Parse the stored policy the same way, so defaults can't make equal policies look different.
    const same = publishedId && stableJson(seedPolicyOf(Policy.parse(toPortablePolicy(await loadVersion(db, publishedId))))) === stableJson(seedPolicyOf(seed.policy));
    if (!same) await publishVersion(db, await saveSeedVersion(db, lender.id, seed));
    results.push({ slug: seed.policy.lender.slug, outcome: same ? 'unchanged' : 'published', fieldsAdded: missing.length });
  }
  return results;
}
