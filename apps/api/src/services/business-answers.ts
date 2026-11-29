/**
 * Saves the business page's answers to the profile and re-checks, on each open loan request, only
 * the lenders those answers affect (D-094). A request whose check is still running is skipped and
 * shows that its answers changed since that check.
 */
import { createBusinessRepo, createRunRepo, markApplicationSubmitted, type Database } from '@lender-match/db';
import { startUnderwriting, type UnderwriteInput } from '@lender-match/workflows';
import { affectedLendersForFields } from './follow-up-answers';
import { validateAnswers } from './validate-answers';

export async function saveBusinessAnswers(
  db: Database,
  trigger: (input: UnderwriteInput) => Promise<string>,
  businessId: string,
  raw: Readonly<Record<string, unknown>>,
) {
  const businesses = createBusinessRepo(db);
  const business = await businesses.get(businessId);
  const { set, clear } = await validateAnswers(db, raw, 'profile');
  await businesses.update(businessId, { set, clear, source: 'follow_up' });

  const savedKeys = [...Object.keys(set), ...clear];
  const affectedLenderIds = await affectedLendersForFields(db, savedKeys);
  const runs = createRunRepo(db);
  const startDeps = { runs, markSubmitted: (id: string) => markApplicationSubmitted(db, id), trigger };
  const rechecked: { applicationId: string; runId: string }[] = [];
  const skipped: string[] = [];
  if (affectedLenderIds.length) {
    for (const app of business.applications.filter((a) => a.status === 'submitted')) {
      if (await runs.openRun(app.id)) {
        skipped.push(app.id);
        continue;
      }
      const { runId } = await startUnderwriting(startDeps, { applicationId: app.id, kind: 'follow_up', lenderIds: affectedLenderIds });
      rechecked.push({ applicationId: app.id, runId });
    }
  }
  return { savedKeys, affectedLenderIds, rechecked, skipped };
}
