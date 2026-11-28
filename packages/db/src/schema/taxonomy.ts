/**
 * Curated industry and equipment taxonomies (D-017). Parents let a rule on a group cover its children.
 * Labels and synonyms live in taxonomy_terms (D-037); each code has one embedding for meaning search.
 */
import { type AnyPgColumn, boolean, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { embeddingColumns, embeddingIndex } from './columns';
import { policyDocuments } from './documents';

/** Where a code came from (D-039): the lender document that introduced it, and why it was added. */
const provenance = () => ({
  createdFromDocumentId: uuid().references((): AnyPgColumn => policyDocuments.id, { onDelete: 'set null' }),
  createdNote: text(),
});

export const industries = pgTable(
  'industries',
  {
    code: text().primaryKey(),
    label: text().notNull(),
    parentCode: text().references((): AnyPgColumn => industries.code, { onDelete: 'restrict' }),
    description: text(),
    ...provenance(),
    ...embeddingColumns(),
  },
  (t) => [embeddingIndex('industries_embedding_hnsw', t.embedding)],
);

export const equipmentTypes = pgTable(
  'equipment_types',
  {
    code: text().primaryKey(),
    label: text().notNull(),
    parentCode: text().references((): AnyPgColumn => equipmentTypes.code, { onDelete: 'restrict' }),
    description: text(),
    isVehicle: boolean().notNull().default(false),
    isTitled: boolean().notNull().default(false),
    requiresCdl: boolean().notNull().default(false),
    ...provenance(),
    ...embeddingColumns(),
  },
  (t) => [embeddingIndex('equipment_types_embedding_hnsw', t.embedding)],
);
