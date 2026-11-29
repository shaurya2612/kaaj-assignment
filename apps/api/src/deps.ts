/** What the routes need, passed in so tests can use the test database and a fake workflow trigger. */
import type { Database } from '@lender-match/db';
import type { DocumentDeps } from '@lender-match/ingestion';
import type { StartDeps } from '@lender-match/workflows';

export type ApiDeps = {
  db: Database;
  documents: DocumentDeps;
  /** Starts ingest-policy and returns Hatchet's run id (D-004). */
  trigger: StartDeps['trigger'];
};
