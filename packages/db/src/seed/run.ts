/**
 * Loads the starting field catalog and taxonomies, then the reviewed lender policies (D-063).
 * Usage: pnpm db:seed. Needs only Postgres (no OpenAI key).
 */
import { createDb } from '../client';
import { seedStartingData } from './seed-starting-data';
import { readLenderSeeds } from './lender-seed-files';
import { seedLenders } from './seed-lenders';
import { loadStartingData } from './starting-data';

const { db, close } = createDb();
try {
  const counts = await seedStartingData(db, loadStartingData());
  console.log(
    `Seeded ${counts.fields} field definitions, ${counts.industries} industries, ${counts.equipmentTypes} equipment types, ${counts.terms} taxonomy terms, ${counts.vectors} vectors.`,
  );
  for (const r of await seedLenders(db, readLenderSeeds())) {
    console.log(`${r.slug}: ${r.outcome === 'published' ? 'published' : 'already up to date'}${r.fieldsAdded ? `, ${r.fieldsAdded} new question${r.fieldsAdded === 1 ? '' : 's'}` : ''}.`);
  }
} finally {
  await close();
}
