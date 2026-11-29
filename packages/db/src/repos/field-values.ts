/** Shared read/write helpers for registry-backed `field_values` rows. */
import type { FieldValueOwner, FieldValueSource } from '@lender-match/core';
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { Database } from '../client';
import { fieldValues } from '../schema';

type Db = Pick<Database, 'select' | 'insert' | 'delete'>;

/** Reads all answered field values for one business or loan application into a flat map. */
export async function readFieldValues(
  db: Db,
  ownerType: FieldValueOwner,
  ownerId: string,
): Promise<Record<string, unknown>> {
  const rows = await db
    .select({ fieldKey: fieldValues.fieldKey, value: fieldValues.value })
    .from(fieldValues)
    .where(and(eq(fieldValues.ownerType, ownerType), eq(fieldValues.ownerId, ownerId)));
  return Object.fromEntries(rows.map((r) => [r.fieldKey, r.value]));
}

/** Reads field values for many owners of one kind in a single query. */
export async function readFieldValuesForMany(
  db: Db,
  ownerType: FieldValueOwner,
  ownerIds: string[],
): Promise<Map<string, Record<string, unknown>>> {
  const map = new Map<string, Record<string, unknown>>();
  if (!ownerIds.length) return map;
  const rows = await db
    .select({ ownerId: fieldValues.ownerId, fieldKey: fieldValues.fieldKey, value: fieldValues.value })
    .from(fieldValues)
    .where(and(eq(fieldValues.ownerType, ownerType), inArray(fieldValues.ownerId, ownerIds)));
  for (const row of rows) {
    const bucket = map.get(row.ownerId) ?? {};
    bucket[row.fieldKey] = row.value;
    map.set(row.ownerId, bucket);
  }
  return map;
}

export type FieldValueWrite = {
  set?: Readonly<Record<string, unknown>>;
  clear?: readonly string[];
  source?: FieldValueSource;
};

/** Upserts answered field values and deletes any cleared keys for an owner. */
export async function writeFieldValues(
  db: Db,
  ownerType: FieldValueOwner,
  ownerId: string,
  input: FieldValueWrite,
): Promise<void> {
  const clear = input.clear ?? [];
  if (clear.length) {
    await db
      .delete(fieldValues)
      .where(and(eq(fieldValues.ownerType, ownerType), eq(fieldValues.ownerId, ownerId), inArray(fieldValues.fieldKey, [...clear])));
  }
  const entries = Object.entries(input.set ?? {}).filter(([, value]) => value !== undefined);
  if (!entries.length) return;
  const now = new Date();
  const source = input.source ?? 'applicant';
  await db
    .insert(fieldValues)
    .values(entries.map(([fieldKey, value]) => ({ ownerType, ownerId, fieldKey, value, source, answeredAt: now })))
    .onConflictDoUpdate({
      target: [fieldValues.ownerType, fieldValues.ownerId, fieldValues.fieldKey],
      set: {
        value: sql`excluded.value`,
        source: sql`excluded.source`,
        answeredAt: sql`excluded.answered_at`,
      },
    });
}
