import { describe, expect, it } from 'vitest';
import { newLender, useTestDb } from '../../../test/helpers';
import { policyDocuments } from '../../schema';
import { createExtractionRunRepo } from '../extraction-run-repo';

describe('createExtractionRunRepo', () => {
  const db = useTestDb();
  const runs = createExtractionRunRepo(db);
  const newDocument = async () =>
    (await db.insert(policyDocuments).values({ filename: 'a.pdf', sha256: 'a'.repeat(64), storagePath: 'p', sizeBytes: 1 }).returning())[0]!;

  it('creates a queued run and records the Hatchet run id', async () => {
    const run = await runs.create((await newDocument()).id);
    expect(run).toMatchObject({ status: 'queued', startedAt: null, finishedAt: null });
    await runs.setHatchetRunId(run.id, 'h-1');
    expect((await runs.get(run.id))?.hatchetRunId).toBe('h-1');
    expect(await runs.get('00000000-0000-4000-8000-000000000000')).toBeNull();
  });

  it('records the start time once, on the first status change', async () => {
    const run = await runs.create((await newDocument()).id);
    await runs.setStatus(run.id, 'extracting');
    const started = (await runs.get(run.id))!.startedAt;
    expect(started).toBeInstanceOf(Date);
    await runs.setStatus(run.id, 'validating');
    expect(await runs.get(run.id)).toMatchObject({ status: 'validating', startedAt: started });
  });

  it('saves the model output and the read-back result', async () => {
    const run = await runs.create((await newDocument()).id);
    await runs.saveExtraction(run.id, { model: 'luna', promptVersion: 'v2', rawOutput: { rules: [] } });
    await runs.saveReadBack(run.id, { verdicts: [{ index: 0, agrees: true, reason: '' }] });
    expect(await runs.get(run.id)).toMatchObject({ model: 'luna', promptVersion: 'v2', rawOutput: { rules: [] }, readBack: { verdicts: [{ index: 0 }] } });
  });

  it('finishes or fails a run with its end time, and a later success clears the error', async () => {
    const run = await runs.create((await newDocument()).id);
    await runs.fail(run.id, 'llm-extract: timeout');
    expect(await runs.get(run.id)).toMatchObject({ status: 'failed', error: 'llm-extract: timeout', finishedAt: expect.any(Date) });
    await runs.finish(run.id);
    expect(await runs.get(run.id)).toMatchObject({ status: 'pending_review', error: null });
  });

  it('finds the output of a lender’s latest run that didn’t fail', async () => {
    const lender = await newLender(db, 'north-bank');
    const [doc] = await db.insert(policyDocuments).values({ filename: 'n.pdf', sha256: 'b'.repeat(64), storagePath: 'q', sizeBytes: 1, lenderId: lender.id }).returning();
    expect(await runs.latestOutputForLender('north-bank')).toBeNull();
    const first = await runs.create(doc!.id);
    await runs.saveExtraction(first.id, { model: 'm', promptVersion: 'v1', rawOutput: { rules: [1] } });
    await runs.finish(first.id);
    const failed = await runs.create(doc!.id);
    await runs.saveExtraction(failed.id, { model: 'm', promptVersion: 'v1', rawOutput: { rules: [2] } });
    await runs.fail(failed.id, 'bad output');
    expect(await runs.latestOutputForLender('north-bank')).toEqual({ runId: first.id, model: 'm', rawOutput: { rules: [1] } });
    expect(await runs.latestOutputForLender('nobody')).toBeNull();
  });
});
