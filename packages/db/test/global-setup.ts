/**
 * Runs once before the database tests: recreates `lender_match_test` from scratch and applies all
 * migrations, so every run starts from the committed schema. Needs `pnpm infra:up`.
 */
import postgres from 'postgres';
import { runMigrations } from '../src/migrate';
import { testDatabaseUrl } from './test-db';

export default async function setup(): Promise<void> {
  const testUrl = testDatabaseUrl();
  const adminUrl = new URL(testUrl);
  adminUrl.pathname = '/postgres';

  const admin = postgres(adminUrl.toString(), { max: 1, onnotice: () => {} });
  try {
    await admin.unsafe('DROP DATABASE IF EXISTS lender_match_test WITH (FORCE)');
    await admin.unsafe('CREATE DATABASE lender_match_test');
  } catch (err) {
    throw new Error('Could not reach Postgres for the database tests. Is it running? (pnpm infra:up)', {
      cause: err,
    });
  } finally {
    await admin.end();
  }
  await runMigrations(testUrl);
}
