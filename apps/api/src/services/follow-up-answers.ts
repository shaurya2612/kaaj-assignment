/** Saves mixed profile/deal follow-up answers to their respective owners and finds affected lenders. */
import { askedSourcesFor } from '@lender-match/core';
import {
  createApplicationRepo,
  createBusinessRepo,
  loadMatchingCatalog,
  loadPublishedPolicies,
  type Database,
} from '@lender-match/db';
import { validateAnswers } from './validate-answers';

/** Returns published lender IDs whose rules read any of `fieldKeys` (directly or via derived fields). */
export async function affectedLendersForFields(db: Database, fieldKeys: readonly string[]): Promise<string[]> {
  if (!fieldKeys.length) return [];
  const wanted = new Set(fieldKeys);
  const [published, { catalog }] = await Promise.all([loadPublishedPolicies(db), loadMatchingCatalog(db)]);
  const catalogMap = new Map(catalog.map((f) => [f.key, f]));
  return published
    .filter((p) =>
      Object.keys(p.fieldImpact ?? {}).some((impactField) =>
        askedSourcesFor(impactField, catalogMap).some((src) => wanted.has(src)),
      ),
    )
    .map((p) => p.lenderId);
}

/** Validates, routes profile vs deal answers, saves with `follow_up` source, and returns affected lender IDs. */
export async function saveFollowUpAnswers(
  db: Database,
  applicationId: string,
  rawAnswers: Readonly<Record<string, unknown>>,
) {
  const applications = createApplicationRepo(db);
  const businesses = createBusinessRepo(db);
  const record = await applications.get(applicationId);
  const { set, clear, fields } = await validateAnswers(db, rawAnswers);
  const scopeOf = new Map(fields.map((f) => [f.key, f.scope]));

  const profileSet: Record<string, unknown> = {};
  const dealSet: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(set)) (scopeOf.get(k) === 'profile' ? profileSet : dealSet)[k] = v;
  const profileClear = clear.filter((k) => scopeOf.get(k) === 'profile');
  const dealClear = clear.filter((k) => scopeOf.get(k) === 'deal');

  if (Object.keys(profileSet).length || profileClear.length) {
    await businesses.update(record.businessId, { set: profileSet, clear: profileClear, source: 'follow_up' });
  }
  if (Object.keys(dealSet).length || dealClear.length) {
    await applications.update(record.id, { set: dealSet, clear: dealClear, source: 'follow_up' });
  }
  const savedKeys = [...Object.keys(set), ...clear];
  const affectedLenderIds = await affectedLendersForFields(db, savedKeys);
  return { record, savedKeys, affectedLenderIds };
}
