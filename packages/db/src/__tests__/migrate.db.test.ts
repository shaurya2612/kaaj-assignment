import { sql } from 'drizzle-orm';
import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { testDatabaseUrl } from '../../test/test-db';
import { createDb } from '../client';
import { MIGRATIONS_FOLDER, runMigrations } from '../migrate';

describe('runMigrations', () => {
  it('records every committed migration, and running again changes nothing', async () => {
    // global-setup already migrated the test database once; this is the second run.
    await runMigrations(testDatabaseUrl());
    const { db, close } = createDb(testDatabaseUrl());
    try {
      const applied = await db.execute<{ count: number }>(
        sql`SELECT count(*)::int AS count FROM drizzle.__drizzle_migrations`,
      );
      const committed = readdirSync(MIGRATIONS_FOLDER).filter((f) => f.endsWith('.sql'));
      expect(applied[0]?.count).toBe(committed.length);

      const tables = await db.execute<{ table_name: string }>(sql`
        SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`);
      expect(tables.map((t) => t.table_name)).toEqual([
        'businesses',
        'equipment_types',
        'extraction_runs',
        'field_definitions',
        'field_values',
        'industries',
        'lenders',
        'loan_applications',
        'match_results',
        'policy_documents',
        'policy_versions',
        'programs',
        'rules',
        'taxonomy_terms',
        'underwriting_runs',
        'unmapped_clauses',
      ]);
    } finally {
      await close();
    }
  });
});
