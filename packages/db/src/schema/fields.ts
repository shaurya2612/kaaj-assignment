/** The field catalog (D-012, D-025, D-027, D-030, D-037): every field a rule can read, and how to ask for it. */
import type { EnrichmentSource, JsonLogic } from '@lender-match/core';
import { sql } from 'drizzle-orm';
import { check, jsonb, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { createdAt, embeddingColumns, embeddingIndex, updatedAt } from './columns';
import { policyDocuments } from './documents';
import { enrichmentSourceEnum, fieldScopeEnum, fieldTierEnum, inputTypeEnum } from './enums';

export const fieldDefinitions = pgTable(
  'field_definitions',
  {
    key: text().primaryKey(),
    label: text().notNull(),
    /** normalizeTerm(label): the exact-match key for search (D-037). Set by the write path. */
    labelNormalized: text(),
    question: text().notNull(),
    helpText: text(),
    inputType: inputTypeEnum().notNull(),
    unit: text(),
    optionsSource: text(),
    options: jsonb().$type<{ value: string; label: string }[]>(),
    validation: jsonb().$type<{ min?: number | null; max?: number | null; integer?: boolean | null }>(),
    tier: fieldTierEnum().notNull(),
    /** profile = asked once at sign-up; deal = per loan request; null for derived fields (D-030). */
    scope: fieldScopeEnum(),
    enrichableFrom: enrichmentSourceEnum().array().$type<EnrichmentSource[]>().notNull().default(sql`'{}'`),
    derivedFrom: jsonb().$type<{ fields: string[]; description: string }>(),
    askWhen: jsonb().$type<JsonLogic>(),
    createdFromDocumentId: uuid().references(() => policyDocuments.id, { onDelete: 'set null' }),
    ...embeddingColumns(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('field_definitions_label_normalized').on(t.labelNormalized),
    embeddingIndex('field_definitions_embedding_hnsw', t.embedding),
    check('field_definitions_scope', sql`(${t.tier} = 'derived') = (${t.scope} IS NULL)`),
    check('field_definitions_derived_from', sql`(${t.tier} = 'derived') = (${t.derivedFrom} IS NOT NULL)`),
  ],
);
