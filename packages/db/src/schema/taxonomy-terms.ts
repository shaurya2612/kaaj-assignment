/**
 * Every searchable wording of a taxonomy code: its label and each synonym (D-037). Exact matching is
 * a B-tree lookup on the normalised term, and the primary key guarantees a wording belongs to one
 * code per taxonomy. The code points at industries or equipment_types depending on `kind`.
 */
import { sql } from 'drizzle-orm';
import { check, index, pgTable, primaryKey, text, uuid } from 'drizzle-orm/pg-core';
import { createdAt } from './columns';
import { policyDocuments } from './documents';
import { taxonomyKindEnum, termSourceEnum } from './enums';
import { equipmentTypes, industries } from './taxonomy';

export const taxonomyTerms = pgTable(
  'taxonomy_terms',
  {
    kind: taxonomyKindEnum().notNull(),
    /** normalizeTerm(term) from @lender-match/core. */
    termNormalized: text().notNull(),
    /** As written, e.g. "Trucking (Local & Long Haul)". */
    term: text().notNull(),
    industryCode: text().references(() => industries.code, { onDelete: 'cascade', onUpdate: 'cascade' }),
    equipmentCode: text().references(() => equipmentTypes.code, { onDelete: 'cascade', onUpdate: 'cascade' }),
    source: termSourceEnum().notNull(),
    /** The lender document a lender_pdf or reviewer term came from. */
    documentId: uuid().references(() => policyDocuments.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.kind, t.termNormalized] }),
    index().on(t.industryCode),
    index().on(t.equipmentCode),
    check(
      'taxonomy_terms_one_code',
      sql`(${t.kind} = 'industry' AND ${t.industryCode} IS NOT NULL AND ${t.equipmentCode} IS NULL)
       OR (${t.kind} = 'equipment' AND ${t.equipmentCode} IS NOT NULL AND ${t.industryCode} IS NULL)`,
    ),
  ],
);
