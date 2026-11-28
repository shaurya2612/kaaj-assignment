/**
 * Writes the starting field catalog and taxonomies to the database. Safe to run repeatedly: rows
 * are upserted by key or code, and nothing is deleted, so fields added in review are kept.
 */
import { sql } from 'drizzle-orm';
import type { Database } from '../client';
import { equipmentTypes, fieldDefinitions, industries } from '../schema';
import type { StartingData } from './starting-data';

export type SeedCounts = { fields: number; industries: number; equipmentTypes: number };

/** Every column except the conflict target and timestamps, set from the incoming row. */
function updateAllExcept(columns: string[], keep: string[]) {
  return Object.fromEntries(
    columns.filter((c) => !keep.includes(c)).map((c) => [c, sql.raw(`excluded.${toSnake(c)}`)]),
  );
}
const toSnake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

/** Parents before children, so the self-referencing foreign key is satisfied row by row. */
function parentsFirst<T extends { code: string; parent: string | null }>(nodes: T[]): T[] {
  const byCode = new Map(nodes.map((n) => [n.code, n]));
  const depth = (n: T): number => (n.parent && byCode.has(n.parent) ? 1 + depth(byCode.get(n.parent)!) : 0);
  return [...nodes].sort((a, b) => depth(a) - depth(b));
}

export async function seedStartingData(db: Database, data: StartingData): Promise<SeedCounts> {
  const fieldRows = data.fields.map(({ value: f }) => ({
    key: f.key,
    label: f.label,
    question: f.question,
    helpText: f.helpText,
    inputType: f.inputType,
    unit: f.unit,
    optionsSource: f.optionsSource,
    options: f.options,
    validation: f.validation,
    tier: f.tier,
    scope: f.scope,
    enrichableFrom: f.enrichableFrom,
    derivedFrom: f.derivedFrom,
    askWhen: f.askWhen,
  }));
  const taxonomyRow = ({ parent, ...n }: { code: string; parent: string | null; label: string }) => ({
    ...n,
    parentCode: parent,
  });
  const industryRows = parentsFirst(data.industries.map((n) => n.value)).map(taxonomyRow);
  const equipmentRows = parentsFirst(data.equipmentTypes.map((n) => n.value)).map(taxonomyRow);

  await db.transaction(async (tx) => {
    await tx
      .insert(fieldDefinitions)
      .values(fieldRows)
      .onConflictDoUpdate({
        target: fieldDefinitions.key,
        set: { ...updateAllExcept(Object.keys(fieldRows[0]!), ['key']), updatedAt: sql`now()` },
      });
    await tx
      .insert(industries)
      .values(industryRows)
      .onConflictDoUpdate({ target: industries.code, set: updateAllExcept(Object.keys(industryRows[0]!), ['code']) });
    await tx
      .insert(equipmentTypes)
      .values(equipmentRows)
      .onConflictDoUpdate({
        target: equipmentTypes.code,
        set: updateAllExcept(Object.keys(equipmentRows[0]!), ['code']),
      });
  });
  return { fields: fieldRows.length, industries: industryRows.length, equipmentTypes: equipmentRows.length };
}
