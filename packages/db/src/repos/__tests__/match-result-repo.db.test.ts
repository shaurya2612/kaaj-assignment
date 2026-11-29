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

    const { latest, history } = await results.latestForApplication(app.id);
    expect(latest).toHaveLength(1);
    expect(latest[0]!.result).toMatchObject({ status: 'eligible', eligible: true, fitScore: 84 });
    expect(history).toHaveLength(1);
    expect(history[0]!.result).toMatchObject({ status: 'needs_info', fitScore: 50 });
  });
});
