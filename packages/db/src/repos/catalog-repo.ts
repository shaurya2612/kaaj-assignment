/**
 * The field catalog and the two taxonomies, for the review screen's pickers. A reviewer can add a
 * field (D-039, simplified in D-050): its key and normalised label must be new. Its search vector is
 * filled on the next extraction (D-037).
 */
import { normalizeTerm, type FieldDefinition } from '@lender-match/core';
import { asc, eq, or } from 'drizzle-orm';
import type { Database } from '../client';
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
};

const codeColumns = <T extends typeof industries | typeof equipmentTypes>(t: T) => ({
  code: t.code,
  label: t.label,
  parentCode: t.parentCode,
  description: t.description,
});

export function createCatalogRepo(db: Database) {
  return {
    listFields: () => db.select(fieldColumns).from(fieldDefinitions).orderBy(asc(fieldDefinitions.key)),
    async createField(field: FieldDefinition) {
      const labelNormalized = normalizeTerm(field.label);
      const clash = await db
        .select({ key: fieldDefinitions.key })
        .from(fieldDefinitions)
        .where(or(eq(fieldDefinitions.key, field.key), eq(fieldDefinitions.labelNormalized, labelNormalized)));
      if (clash.length) throw new ConflictError('duplicate', `a field with key "${field.key}" or label "${field.label}" already exists (${clash[0]!.key})`);
      const [row] = await db.insert(fieldDefinitions).values(fieldRow(field)).returning(fieldColumns);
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
