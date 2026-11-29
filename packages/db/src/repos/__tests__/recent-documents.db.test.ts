import { describe, expect, it } from 'vitest';
import { saveTestDraft, useTestDb } from '../../../test/helpers';
import { createExtractionRunRepo } from '../extraction-run-repo';
import { recentDocuments } from '../recent-documents';

describe('recentDocuments', () => {
  const db = useTestDb();

  it('lists documents by their latest run, with lender and status', async () => {
    const a = await saveTestDraft(db, {}, 'a'.repeat(64));
    const b = await saveTestDraft(db, {}, 'b'.repeat(64));
    const runs = createExtractionRunRepo(db);
    const rerun = await runs.create(a.documentId);
    await runs.fail(rerun.id, 'boom');
    const list = await recentDocuments(db);
    expect(list.map((d) => [d.id, d.status, d.lenderName])).toEqual([
      [a.documentId, 'failed', 'Acme'],
      [b.documentId, 'queued', 'Acme'],
    ]);
    expect(await recentDocuments(db, 1)).toHaveLength(1);
  });

  it('is empty before any upload', async () => {
    expect(await recentDocuments(db)).toEqual([]);
  });
});
