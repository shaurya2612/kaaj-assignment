/**
 * Refreshes only the field catalog (questions and their validation), taxonomies and search vectors
 * from the seed files. Lender policies and businesses are left alone.
 * Usage: pnpm db:seed:fields, after changing field-definitions.json, industries.json or equipment-types.json.
 */
import { createDb } from '../client';
import { seedStartingData } from './seed-starting-data';
import { loadStartingData } from './starting-data';

const { db, close } = createDb();
try {
  const counts = await seedStartingData(db, loadStartingData());
  console.log(
    `Updated ${counts.fields} field definitions, ${counts.industries} industries, ${counts.equipmentTypes} equipment types, ${counts.terms} taxonomy terms, ${counts.vectors} vectors. Lenders and businesses were not changed.`,
  );
} finally {
  await close();
}
