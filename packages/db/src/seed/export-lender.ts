/**
 * Writes a lender's published policy to `seed-data/lenders/<slug>.json` (D-063).
 * Usage: pnpm db:export-lender <lender-slug> <guideline-file.md>
 * The guideline file is the lender's text in `.data/lender_guidelines/`, which its quotes come from.
 */
import { FieldDefinition } from '@lender-match/core';
import { createDb } from '../client';
import { createCatalogRepo } from '../repos/catalog-repo';
import { createLenderRepo } from '../repos/lender-repo';
import { loadVersion } from '../repos/versions';
import { toLenderSeed } from './lender-seed';
import { writeLenderSeed } from './lender-seed-files';

const [slug, guidelineFile] = process.argv.slice(2);
if (!slug || !guidelineFile) throw new Error('usage: pnpm db:export-lender <lender-slug> <guideline-file.md>');

const { db, close } = createDb();
try {
  const lender = (await createLenderRepo(db).list()).find((l) => l.slug === slug);
  if (!lender?.publishedVersion) throw new Error(`${slug} has no published version to export`);
  const catalog = (await createCatalogRepo(db).allFields()).map((f) => FieldDefinition.parse(f));
  const seed = toLenderSeed(await loadVersion(db, lender.publishedVersion.id), catalog, guidelineFile);
  console.log(`Wrote ${writeLenderSeed(seed)}: ${seed.policy.rules.length} rules, ${seed.fields.length} extended questions.`);
} finally {
  await close();
}
