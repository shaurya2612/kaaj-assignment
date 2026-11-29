/**
 * Starts ingesting an uploaded PDF (D-004, D-049): stores it (the same file twice is one document),
 * creates an extraction run, and starts the workflow without waiting. Callers then follow the run's
 * status in our database. Each call starts a new run, so uploading a file again re-extracts it.
 */
import type { ExtractionRunRepo } from '@lender-match/db';
import { storeDocument, type DocumentDeps, type Upload } from '@lender-match/ingestion';
import type { IngestInput, RetriedStep } from './types';

export type StartDeps = {
  documents: DocumentDeps;
  runs: Pick<ExtractionRunRepo, 'create' | 'setHatchetRunId' | 'fail'>;
  /** Starts the workflow and returns Hatchet's run id. */
  trigger(input: IngestInput): Promise<string>;
};

export type Started = { documentId: string; extractionRunId: string; hatchetRunId: string; duplicateDocument: boolean };

export async function startIngestion(deps: StartDeps, upload: Upload, options: { failOnce?: RetriedStep | null } = {}): Promise<Started> {
  const { document, duplicate } = await storeDocument(deps.documents, upload);
  return { documentId: document.id, ...(await startRun(deps, document.id, options.failOnce ?? null)), duplicateDocument: duplicate };
}

/** Reads a stored document again as a new run, e.g. after one didn't finish (D-051). */
export async function restartIngestion(deps: StartDeps, documentId: string): Promise<Started> {
  const document = await deps.documents.repo.findById(documentId);
  if (!document) throw new Error(`document ${documentId} not found`);
  return { documentId, ...(await startRun(deps, documentId, null)), duplicateDocument: true };
}

async function startRun(deps: StartDeps, documentId: string, failOnce: RetriedStep | null) {
  const run = await deps.runs.create(documentId);
  try {
    const hatchetRunId = await deps.trigger({ extractionRunId: run.id, documentId, failOnce });
    await deps.runs.setHatchetRunId(run.id, hatchetRunId);
    return { extractionRunId: run.id, hatchetRunId };
  } catch (err) {
    // A run that never started must not sit in "queued" forever.
    await deps.runs.fail(run.id, `could not start the workflow: ${(err as Error).message}`);
    throw err;
  }
}
