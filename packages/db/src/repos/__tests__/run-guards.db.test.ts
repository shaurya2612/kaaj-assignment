import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { unmappedClauses } from '../../schema';
import { saveTestDraft, useTestDb } from '../../../test/helpers';
import { createApplicationRepo } from '../application-repo';
import { createBusinessRepo } from '../business-repo';
import { createRunRepo } from '../run-repo';
import { createRunGuards } from '../run-guards';
import { publishVersion } from '../versions/publish-version';
import { resolveClause } from '../versions/resolve-clause';

describe('createRunGuards', () => {
  const db = useTestDb();
  const guards = createRunGuards(db);
  const runs = createRunRepo(db);

  async function newApplication() {
    const biz = await createBusinessRepo(db).create({ name: 'Harbor Freight Co' });
    return createApplicationRepo(db).create(biz.id);
  }

  it('finds the open run, and none once every run has finished', async () => {
    const app = await newApplication();
    expect(await guards.openRun(app.id)).toBeNull();

    const run = await runs.create({ applicationId: app.id });
    await runs.setStatus(run.id, 'evaluating');
    expect(await guards.openRun(app.id)).toMatchObject({ id: run.id, status: 'evaluating' });

    await runs.setStatus(run.id, 'completed');
    expect(await guards.openRun(app.id)).toBeNull();
  });

  it('returns the newest finished run that saved its answers, skipping open and carried-over runs', async () => {
    const app = await newApplication();
    const checked = await runs.create({ applicationId: app.id });
    await runs.saveFeatures(checked.id, { 'guarantor.fico': 700 }, new Date());
    await runs.setStatus(checked.id, 'completed');
    const carried = await runs.create({ applicationId: app.id, kind: 'recheck' });
    await runs.setStatus(carried.id, 'completed');
    const open = await runs.create({ applicationId: app.id });
    await runs.saveFeatures(open.id, { 'guarantor.fico': 720 }, new Date());

    expect(await guards.latestCheckedSnapshot(app.id)).toMatchObject({ id: checked.id, features: { 'guarantor.fico': 700 } });
  });

  it('claims one re-check run per application and published version, returning it again on a retry', async () => {
    const draft = await saveTestDraft(db);
    const clauses = await db.select().from(unmappedClauses).where(eq(unmappedClauses.policyVersionId, draft.policyVersionId));
    await resolveClause(db, clauses[0]!.id, { resolution: 'dismissed', note: 'handled elsewhere' });
    await publishVersion(db, draft.policyVersionId);
    const app = await newApplication();
    const input = { applicationId: app.id, lenderId: draft.lenderId, versionId: draft.policyVersionId, asOf: new Date() };

    const first = await guards.claimRecheckRun(input);
    expect(first.created).toBe(true);
    expect(first.run).toMatchObject({ kind: 'recheck', scopedLenderIds: [draft.lenderId], recheckVersionId: draft.policyVersionId });

    const again = await guards.claimRecheckRun(input);
    expect(again).toMatchObject({ created: false, run: { id: first.run.id } });
  });
});
