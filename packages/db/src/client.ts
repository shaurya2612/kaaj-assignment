import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

export type Database = ReturnType<typeof createDb>['db'];

/** Creates a Drizzle client. Call `close()` when a script or test is done with it. */
export function createDb(url = process.env.DATABASE_URL) {
  if (!url) throw new Error('DATABASE_URL is not set (see .env.example)');
  const sqlClient = postgres(url, { max: 10, onnotice: () => {} });
  const db = drizzle(sqlClient, { schema, casing: 'snake_case' });
  return { db, close: () => sqlClient.end() };
}
