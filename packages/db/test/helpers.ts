/** Shared helpers for database tests: a client on the test database, a reset, and small factories. */
import { sql } from 'drizzle-orm';
import { afterAll, beforeEach } from 'vitest';
import { createDb } from '../src/client';
import { fieldDefinitions, lenders, policyVersions, programs } from '../src/schema';
import { testDatabaseUrl } from './test-db';

export const UNIQUE = '23505';
export const FOREIGN_KEY = '23503';
export const CHECK = '23514';

/** A client on `lender_match_test`, emptied before each test and closed after the file. */
export function useTestDb() {
  const { db, close } = createDb(testDatabaseUrl());
  afterAll(() => close());
  beforeEach(async () => {
    await db.execute(sql`TRUNCATE
      rules, unmapped_clauses, programs, policy_versions, extraction_runs, policy_documents,
      lenders, field_definitions, industries, equipment_types
      RESTART IDENTITY CASCADE`);
    await db.insert(fieldDefinitions).values([
      { key: 'guarantor.fico', label: 'FICO', question: 'FICO?', inputType: 'number', tier: 'core', scope: 'profile' },
      { key: 'loan.amount', label: 'Amount', question: 'Amount?', inputType: 'currency', tier: 'core', scope: 'deal' },
    ]);
  });
  return db;
}
export type TestDb = ReturnType<typeof useTestDb>;

/** Postgres error code of a failed query (Drizzle wraps the driver error in `cause`). */
export async function pgErrorCode(query: PromiseLike<unknown>): Promise<string | undefined> {
  try {
    await query;
    return undefined;
  } catch (err) {
    const e = err as { code?: string; cause?: { code?: string } };
    return e.cause?.code ?? e.code;
  }
}

export async function newLender(db: TestDb, slug = 'stearns-bank') {
  const [lender] = await db.insert(lenders).values({ slug, name: slug }).returning();
  return lender!;
}

export async function newVersion(db: TestDb, lenderId: string, versionNo = 1, status: 'draft' | 'published' = 'draft') {
  const publishedAt = status === 'published' ? new Date() : null;
  const [version] = await db.insert(policyVersions).values({ lenderId, versionNo, status, publishedAt }).returning();
  return version!;
}

export async function newProgram(db: TestDb, policyVersionId: string, key = 'tier_1') {
  const [program] = await db.insert(programs).values({ policyVersionId, key, name: key, rank: 1 }).returning();
  return program!;
}
