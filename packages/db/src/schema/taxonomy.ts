/** Curated industry and equipment taxonomies (D-017). Parents let a rule on a group cover its children. */
import { sql } from 'drizzle-orm';
import { type AnyPgColumn, boolean, pgTable, text } from 'drizzle-orm/pg-core';

export const industries = pgTable('industries', {
  code: text().primaryKey(),
  label: text().notNull(),
  parentCode: text().references((): AnyPgColumn => industries.code, { onDelete: 'restrict' }),
  synonyms: text().array().notNull().default(sql`'{}'::text[]`),
  description: text(),
});

export const equipmentTypes = pgTable('equipment_types', {
  code: text().primaryKey(),
  label: text().notNull(),
  parentCode: text().references((): AnyPgColumn => equipmentTypes.code, { onDelete: 'restrict' }),
  synonyms: text().array().notNull().default(sql`'{}'::text[]`),
  description: text(),
  isVehicle: boolean().notNull().default(false),
  isTitled: boolean().notNull().default(false),
  requiresCdl: boolean().notNull().default(false),
});
