/** What the routes need, passed in so tests can use the test database and a fake workflow trigger. */
import type { Database } from '@lender-match/db';
import type { DocumentDeps } from '@lender-match/ingestion';
import type { RecheckLenderInput, StartDeps, UnderwriteInput } from '@lender-match/workflows';
import type { FieldReviewer } from './services/field-reviewer';

export type ApiDeps = {
  db: Database;
  documents: DocumentDeps;
  /** Starts ingest-policy and returns Hatchet's run id (D-004). */
  trigger: StartDeps['trigger'];
  /** Starts underwrite and returns Hatchet's run id (D-004). */
  triggerUnderwrite: (input: UnderwriteInput) => Promise<string>;
  /** Starts recheck-lender when a policy version is published. */
  triggerRecheck: (input: RecheckLenderInput) => Promise<string>;
  /** Checks a reviewer's new question before it is saved (D-055). */
  fieldReviewer: FieldReviewer;
  /** Accept the submit route's forced-failure switches (ENABLE_FAULT_INJECTION=1; demos only). */
  faultInjection?: boolean;
};
