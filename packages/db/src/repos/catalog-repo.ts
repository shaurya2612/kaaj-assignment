/**
 * The field catalog and the two taxonomies, for the review screen's pickers. A reviewer can add a
 * field (D-039, simplified in D-050): its key and normalised label must be new. Its search vector is
 * filled on the next extraction (D-037).
 */
import { normalizeTerm, type FieldDefinition, type FieldScope, type FieldTier } from '@lender-match/core';
import { and, asc, eq, ne, or } from 'drizzle-orm';
import type { Database } from '../client';
import { visibleFields } from './field-visibility';
import { equipmentTypes, fieldDefinitions, industries } from '../schema';
import { fieldRow } from './field-row';
import { ConflictError } from './versions/errors';

const fieldColumns = {
  key: fieldDefinitions.key,
  label: fieldDefinitions.label,
  question: fieldDefinitions.question,
  helpText: fieldDefinitions.helpText,
  inputType: fieldDefinitions.inputType,
  unit: fieldDefinitions.unit,
  optionsSource: fieldDefinitions.optionsSource,
  options: fieldDefinitions.options,
  validation: fieldDefinitions.validation,
  tier: fieldDefinitions.tier,
  scope: fieldDefinitions.scope,
  derivedFrom: fieldDefinitions.derivedFrom,
  askWhen: fieldDefinitions.askWhen,
  createdFromDocumentId: fieldDefinitions.createdFromDocumentId,
  status: fieldDefinitions.status,
};

const codeColumns = <T extends typeof industries | typeof equipmentTypes>(t: T) => ({
  code: t.code,
  label: t.label,
  parentCode: t.parentCode,
  description: t.description,
});

export function createCatalogRepo(db: Database) {
  return {
    /** Active fields, plus the provisional ones of `versionId` when given (D-056). */
    listFields: (versionId?: string | null) => db.select(fieldColumns).from(fieldDefinitions).where(visibleFields(versionId)).orderBy(asc(fieldDefinitions.key)),
    /** Active askable form fields filtered by optional scope and tier (D-056). */
    listFormFields: (filter: { scope?: FieldScope; tier?: Exclude<FieldTier, 'derived'> } = {}) => {
      const conds = [eq(fieldDefinitions.status, 'active'), ne(fieldDefinitions.tier, 'derived')];
      if (filter.scope) conds.push(eq(fieldDefinitions.scope, filter.scope));
      if (filter.tier) conds.push(eq(fieldDefinitions.tier, filter.tier));
      return db.select(fieldColumns).from(fieldDefinitions).where(and(...conds)).orderBy(asc(fieldDefinitions.key));
    },
    /** Every field, provisional or not: what a new key or label must not clash with. */
    allFields: () => db.select(fieldColumns).from(fieldDefinitions).orderBy(asc(fieldDefinitions.key)),
    /** Saves a field; with `provisionalIn`, it stays provisional inside that draft until it is published (D-056). */
    async createField(field: FieldDefinition, provisionalIn?: string) {
      const labelNormalized = normalizeTerm(field.label);
      const clash = await db
        .select({ key: fieldDefinitions.key })
        .from(fieldDefinitions)
        .where(or(eq(fieldDefinitions.key, field.key), eq(fieldDefinitions.labelNormalized, labelNormalized)));
      if (clash.length) throw new ConflictError('duplicate', `a field with key "${field.key}" or label "${field.label}" already exists (${clash[0]!.key})`);
      const provisional = provisionalIn ? { status: 'provisional' as const, introducedInVersionId: provisionalIn } : {};
      const [row] = await db.insert(fieldDefinitions).values({ ...fieldRow(field), ...provisional }).returning(fieldColumns);
      return row!;
    },
    async taxonomy() {
      const [industryRows, equipmentRows] = await Promise.all([
        db.select(codeColumns(industries)).from(industries).orderBy(asc(industries.code)),
        db.select(codeColumns(equipmentTypes)).from(equipmentTypes).orderBy(asc(equipmentTypes.code)),
      ]);
      return { industries: industryRows, equipmentTypes: equipmentRows };
    },
  };
}
export type CatalogRepo = ReturnType<typeof createCatalogRepo>;
