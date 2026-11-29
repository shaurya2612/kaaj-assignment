/**
 * Loads the starting field catalog and taxonomies. Usage: pnpm db:seed
 * Needs only Postgres (no OpenAI key). Lender policies are added to this script once they exist.
 */
import { createDb } from '../client';
import { seedStartingData } from './seed-starting-data';
import { loadStartingData } from './starting-data';

const { db, close } = createDb();
try {
  const counts = await seedStartingData(db, loadStartingData());
  console.log(
    `Seeded ${counts.fields} field definitions, ${counts.industries} industries, ${counts.equipmentTypes} equipment types, ${counts.terms} taxonomy terms, ${counts.vectors} vectors.`,
  );
} finally {
  await close();
}
