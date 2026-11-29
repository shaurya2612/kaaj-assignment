/**
 * The fallbacks when search finds nothing (D-036): walk a taxonomy from the top down, or list every
 * field in one group. Both are small, bounded lists, whatever the catalog size.
 */
import type { FieldGroup, FieldTier, InputType, TaxonomyKind } from '@lender-match/core';
import { sql } from 'drizzle-orm';
import type { Database } from '../client';
import { equipmentTypes, fieldDefinitions, industries } from '../schema';

export type TaxonomyNodeSummary = { code: string; label: string; description: string | null; childCount: number };
export type FieldSummary = { key: string; label: string; question: string; tier: FieldTier; inputType: InputType };

/** The children of `parent`, or the top-level codes when `parent` is null, alphabetically. */
export async function browseTaxonomy(db: Database, kind: TaxonomyKind, parent: string | null): Promise<TaxonomyNodeSummary[]> {
  const t = kind === 'industry' ? industries : equipmentTypes;
  const where = parent === null ? sql`p.parent_code IS NULL` : sql`p.parent_code = ${parent}`;
  const rows = await db.execute<TaxonomyNodeSummary>(sql`
    SELECT p.code, p.label, p.description, (SELECT count(*) FROM ${t} c WHERE c.parent_code = p.code)::int AS "childCount"
    FROM ${t} p WHERE ${where} ORDER BY p.label`);
  return [...rows];
}

/** Every field whose key starts with `group.`, core first, then by label. */
/** Active fields only: a draft's provisional questions aren't offered to other extractions (D-056). */
export async function listFields(db: Database, group: FieldGroup): Promise<FieldSummary[]> {
  const rows = await db.execute<FieldSummary>(sql`
    SELECT key, label, question, tier, input_type AS "inputType" FROM ${fieldDefinitions}
    WHERE key LIKE ${`${group}.%`} AND status = 'active'
    ORDER BY CASE tier WHEN 'core' THEN 0 WHEN 'derived' THEN 1 ELSE 2 END, label`);
  return [...rows];
}
