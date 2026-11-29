import { describe, expect, it, vi } from 'vitest';
import { makePdf, memoryRepo, memoryStorage } from '../../../../ingestion/test/helpers';
import { restartIngestion, startIngestion, type StartDeps } from '../start-ingestion';

async function setup(trigger: StartDeps['trigger']) {
  const runs = { create: vi.fn(async (documentId: string) => ({ id: `run-${documentId}` }) as never), setHatchetRunId: vi.fn(), fail: vi.fn() };
  const deps = { documents: { repo: memoryRepo(), storage: memoryStorage() }, runs, trigger: vi.fn(trigger) };
  const upload = { filename: 'guide.pdf', bytes: await makePdf(['Minimum FICO 700']) };
  return { deps, runs, upload };
}

describe('startIngestion', () => {
  it('stores the PDF, creates a run and starts the workflow with IDs only (D-004)', async () => {
    const { deps, runs, upload } = await setup(async () => 'hatchet-1');
    const started = await startIngestion(deps, upload, { failOnce: 'llm-extract' });
    const documentId = deps.documents.repo.docs[0]!.id;
    expect(started).toEqual({ documentId, extractionRunId: `run-${documentId}`, hatchetRunId: 'hatchet-1', duplicateDocument: false });
    expect(deps.trigger).toHaveBeenCalledWith({ extractionRunId: `run-${documentId}`, documentId, failOnce: 'llm-extract' });
    expect(runs.setHatchetRunId).toHaveBeenCalledWith(`run-${documentId}`, 'hatchet-1');
  });

  it('starts a new run for a file it already has, without storing it again', async () => {
    const { deps, upload } = await setup(async () => 'h');
    await startIngestion(deps, upload);
    const again = await startIngestion(deps, upload);
    expect(again.duplicateDocument).toBe(true);
    expect(deps.documents.repo.docs).toHaveLength(1);
    expect(deps.trigger).toHaveBeenCalledTimes(2);
  });

  it('marks the run failed when the workflow cannot be started', async () => {
    const { deps, runs, upload } = await setup(async () => {
      throw new Error('engine down');
    });
    await expect(startIngestion(deps, upload)).rejects.toThrow('engine down');
    expect(runs.fail).toHaveBeenCalledWith(expect.any(String), 'could not start the workflow: engine down');
  });
});

describe('restartIngestion', () => {
  it('starts a new run on a stored document without uploading it again', async () => {
    const { deps, upload } = await setup(async () => 'h-2');
    const first = await startIngestion(deps, upload);
    const again = await restartIngestion(deps, first.documentId);
    expect(again).toMatchObject({ documentId: first.documentId, hatchetRunId: 'h-2', duplicateDocument: true });
    expect(deps.trigger).toHaveBeenLastCalledWith({ extractionRunId: again.extractionRunId, documentId: first.documentId, failOnce: null });
    await expect(restartIngestion(deps, 'missing')).rejects.toThrow('document missing not found');
  });
});
