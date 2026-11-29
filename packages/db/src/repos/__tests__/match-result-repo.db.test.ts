import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { unmappedClauses } from '../../schema';
import { saveTestDraft, useTestDb } from '../../../test/helpers';
import { createApplicationRepo } from '../application-repo';
import { createBusinessRepo } from '../business-repo';
import { createMatchResultRepo } from '../match-result-repo';
import { createRunRepo } from '../run-repo';
import { publishVersion } from '../versions/publish-version';
import { resolveClause } from '../versions/resolve-clause';

describe('createMatchResultRepo', () => {
  const db = useTestDb();
  const businesses = createBusinessRepo(db);
  const apps = createApplicationRepo(db);
  const runs = createRunRepo(db);
  const results = createMatchResultRepo(db);

  it('upserts per-lender results safely across runs and separates latest from history', async () => {
    const draft = await saveTestDraft(db);
    const clauses = await db.select().from(unmappedClauses).where(eq(unmappedClauses.policyVersionId, draft.policyVersionId));
    await resolveClause(db, clauses[0]!.id, { resolution: 'dismissed', note: 'handled elsewhere' });
    await publishVersion(db, draft.policyVersionId);

    const biz = await businesses.create({ name: 'Rivera Co' });
    const app = await apps.create(biz.id);
    const run1 = await runs.create({ applicationId: app.id, kind: 'submit' });
    const run2 = await runs.create({ applicationId: app.id, kind: 'follow_up' });

    await results.upsertBatch(run1.id, [
      {
        lenderId: draft.lenderId,
        policyVersionId: draft.policyVersionId,
        status: 'needs_info',
        eligible: false,
        summary: 'We need 1 more answer',
        bestConfirmed: null,
        pendingBetter: { key: 'gold', name: 'Gold', rank: 1, rateNote: null, missingFields: ['guarantor.fico'] },
        fitScore: 50,
        provisional: true,
        missingFields: ['guarantor.fico'],
      },
    ]);
    await results.upsertBatch(run2.id, [
      {
        lenderId: draft.lenderId,
        policyVersionId: draft.policyVersionId,
        status: 'eligible',
        eligible: true,
        summary: 'Eligible on Gold',
        bestProgramKey: 'gold',
        bestConfirmed: { key: 'gold', name: 'Gold', rank: 1, rateNote: null },
        pendingBetter: null,
        fitScore: 84,
        provisional: false,
      },
    ]);

    await runs.setStatus(run1.id, 'completed');
    await runs.setStatus(run2.id, 'completed');

    const { latest, history } = await results.latestForApplication(app.id);
    expect(latest).toHaveLength(1);
    expect(latest[0]!.result).toMatchObject({ status: 'eligible', eligible: true, fitScore: 84 });
    expect(history).toHaveLength(1);
    expect(history[0]!.result).toMatchObject({ status: 'needs_info', fitScore: 50 });

    // A newer run that was cancelled, and one still checking lenders, never replace finished results (D-086).
    const cancelled = await runs.create({ applicationId: app.id, kind: 'submit' });
    const running = await runs.create({ applicationId: app.id, kind: 'submit' });
    const partial = { lenderId: draft.lenderId, policyVersionId: draft.policyVersionId, status: 'ineligible' as const, eligible: false, summary: 'old answers', fitScore: 0, provisional: false };
    await results.upsertBatch(cancelled.id, [partial]);
    await results.upsertBatch(running.id, [partial]);
    await runs.setStatus(cancelled.id, 'cancelled');
    await runs.setStatus(running.id, 'evaluating');

    const after = await results.latestForApplication(app.id);
    expect(after.latest[0]!.result).toMatchObject({ runId: run2.id, status: 'eligible' });
    expect(after.history.map((h) => h.result.runId)).toEqual([run1.id]);
  });
});
