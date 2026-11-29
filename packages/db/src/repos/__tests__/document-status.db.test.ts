import { describe, expect, it } from 'vitest';
import { saveTestDraft, useTestDb } from '../../../test/helpers';
import { documentStatus } from '../document-status';
import { createExtractionRunRepo } from '../extraction-run-repo';

describe('documentStatus', () => {
  const db = useTestDb();

  it('lists runs newest first, each with the draft it produced', async () => {
    const { documentId, extractionRunId, policyVersionId } = await saveTestDraft(db);
    const later = await createExtractionRunRepo(db).create(documentId);
    const status = await documentStatus(db, documentId);
    expect(status).toMatchObject({ id: documentId, filename: 'acme.pdf' });
    expect(status.runs.map((r) => [r.id, r.status, r.draftVersionId])).toEqual([
      [later.id, 'queued', null],
      [extractionRunId, 'queued', policyVersionId],
    ]);
    expect('pages' in status).toBe(false);
  });

  it('404s for an unknown document', async () => {
    await expect(documentStatus(db, '00000000-0000-4000-8000-000000000000')).rejects.toMatchObject({ name: 'NotFoundError' });
  });
});
