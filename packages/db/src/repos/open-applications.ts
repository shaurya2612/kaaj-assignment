/** Underwriting-focused DB helpers: submitting applications, loading matching catalog, and open submitted apps. */
import { FieldDefinition, type EquipmentType, type Industry, type TaxonomyCatalog } from '@lender-match/core';
import { and, asc, desc, eq } from 'drizzle-orm';
import type { Database } from '../client';
import { equipmentTypes, fieldDefinitions, industries, loanApplications, matchResults, underwritingRuns } from '../schema';
import { readFieldValuesForMany } from './field-values';
import { ConflictError, NotFoundError } from './versions/errors';

export type MatchingCatalog = {
  catalog: FieldDefinition[];
  taxonomy: TaxonomyCatalog;
};

export type OpenSubmittedApp = {
  id: string;
  businessId: string;
  answers: Record<string, unknown>;
};

export type LatestLenderResultRow = typeof matchResults.$inferSelect;

/** Transitions a draft loan request to submitted; refuses missing (404) or withdrawn (409) requests. */
export async function markApplicationSubmitted(db: Database, applicationId: string): Promise<void> {
  const [row] = await db.select().from(loanApplications).where(eq(loanApplications.id, applicationId));
  if (!row) throw new NotFoundError('application', applicationId);
  if (row.status === 'withdrawn') throw new ConflictError('withdrawn', 'withdrawn loan requests cannot be submitted');
  if (row.status === 'submitted') return;
  const now = new Date();
  await db
    .update(loanApplications)
    .set({ status: 'submitted', submittedAt: row.submittedAt ?? now, updatedAt: now })
    .where(eq(loanApplications.id, applicationId));
}

/** Loads active field definitions (D-056) and full industry/equipment taxonomies (with equipment flags). */
export async function loadMatchingCatalog(db: Database): Promise<MatchingCatalog> {
  const [fieldRows, indRows, eqRows] = await Promise.all([
    db.select().from(fieldDefinitions).where(eq(fieldDefinitions.status, 'active')).orderBy(asc(fieldDefinitions.key)),
    db.select().from(industries).orderBy(asc(industries.code)),
    db.select().from(equipmentTypes).orderBy(asc(equipmentTypes.code)),
  ]);
  const catalog = fieldRows.map((f) => FieldDefinition.parse(f));
  const taxonomy: TaxonomyCatalog = {
    industries: indRows.map<Industry>((i) => ({
      code: i.code,
      label: i.label,
      parent: i.parentCode,
      synonyms: [],
      description: i.description,
    })),
    equipmentTypes: eqRows.map<EquipmentType>((e) => ({
      code: e.code,
      label: e.label,
      parent: e.parentCode,
      synonyms: [],
      description: e.description,
      isVehicle: e.isVehicle,
      isTitled: e.isTitled,
      requiresCdl: e.requiresCdl,
    })),
  };
  return { catalog, taxonomy };
}

/** Lists every open submitted (non-draft, non-withdrawn) application with merged profile + deal answers. */
export async function listOpenSubmittedApplications(db: Database): Promise<OpenSubmittedApp[]> {
  const apps = await db
    .select({ id: loanApplications.id, businessId: loanApplications.businessId })
    .from(loanApplications)
    .where(eq(loanApplications.status, 'submitted'))
    .orderBy(desc(loanApplications.createdAt));
  if (!apps.length) return [];
  const businessIds = [...new Set(apps.map((a) => a.businessId))];
  const appIds = apps.map((a) => a.id);
  const [profileMap, dealMap] = await Promise.all([
    readFieldValuesForMany(db, 'business', businessIds),
    readFieldValuesForMany(db, 'application', appIds),
  ]);
  return apps.map((a) => ({
    id: a.id,
    businessId: a.businessId,
    answers: { ...(profileMap.get(a.businessId) ?? {}), ...(dealMap.get(a.id) ?? {}) },
  }));
}

/** Returns the latest stored match result for `lenderId` per open application, keyed by applicationId. */
export async function listLatestResultsForLender(
  db: Database,
  lenderId: string,
): Promise<Map<string, LatestLenderResultRow>> {
  const rows = await db
    .selectDistinctOn([underwritingRuns.applicationId], {
      applicationId: underwritingRuns.applicationId,
      result: matchResults,
    })
    .from(matchResults)
    .innerJoin(underwritingRuns, eq(underwritingRuns.id, matchResults.runId))
    .where(and(eq(matchResults.lenderId, lenderId), eq(underwritingRuns.status, 'completed')))
    .orderBy(underwritingRuns.applicationId, desc(underwritingRuns.createdAt), desc(matchResults.createdAt));
  return new Map(rows.map((r) => [r.applicationId, r.result]));
}
