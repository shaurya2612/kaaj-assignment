import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../../test/helpers';
import { createApplicationRepo } from '../application-repo';
import { createBusinessRepo } from '../business-repo';
import { createRunRepo } from '../run-repo';

describe('createRunRepo', () => {
  const db = useTestDb();
  const businesses = createBusinessRepo(db);
  const apps = createApplicationRepo(db);
  const runs = createRunRepo(db);

  it('creates, updates status/progress/features, and fetches the latest run for an application', async () => {
    const biz = await businesses.create({ name: 'Apex Co' });
    const app = await apps.create(biz.id);

    const run = await runs.create({ applicationId: app.id, kind: 'submit', totalLenders: 5 });
    expect(run.status).toBe('queued');

    await runs.setHatchetRunId(run.id, 'hatchet-123');
    await runs.setStatus(run.id, 'validating');
    await runs.saveFeatures(run.id, { 'guarantor.fico': 720 }, new Date('2026-11-29T00:00:00Z'));
    await runs.incrementCompleted(run.id, 3);
    await runs.setStatus(run.id, 'completed');

    const latest = await runs.latestForApplication(app.id);
    expect(latest).toMatchObject({
      id: run.id,
      hatchetRunId: 'hatchet-123',
      status: 'completed',
      totalLenders: 5,
      completedLenders: 3,
      features: { 'guarantor.fico': 720 },
    });
    expect(latest?.startedAt).toBeInstanceOf(Date);
    expect(latest?.finishedAt).toBeInstanceOf(Date);
  });
});
