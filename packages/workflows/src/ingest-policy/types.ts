/** The ingest-policy workflow's input and the dependencies its steps are given (D-004, D-049). */
import type { Policy, RenderVocabulary } from '@lender-match/core';
import type { CatalogContext, DraftInput, ExtractionRunRepo, SavedDraft } from '@lender-match/db';
import type { DocumentDeps, ExtractionDocument, ExtractionResult, PromptField, Verdict } from '@lender-match/ingestion';

/** The steps that retry, so a demo can make one of them fail once and watch Hatchet retry it. */
export const RETRIED_STEPS = ['extract-text', 'llm-extract', 'read-back'] as const;
export type RetriedStep = (typeof RETRIED_STEPS)[number];

/** IDs only: every step reads what it needs from our database. */
export type IngestInput = {
  extractionRunId: string;
  documentId: string;
  /** Throw on this step's first attempt, to show a retry in the dashboard. */
  failOnce?: RetriedStep | null;
};

export type IngestDeps = {
  runs: Pick<ExtractionRunRepo, 'get' | 'setStatus' | 'saveExtraction' | 'saveReadBack' | 'finish' | 'fail'>;
  documents: DocumentDeps;
  /** The core and derived fields the prompt lists. */
  promptFields(): Promise<PromptField[]>;
  catalog(): Promise<CatalogContext>;
  /** The name of the lender a document is filed under, given to the model as context (D-051). */
  lenderName(lenderId: string): Promise<string | null>;
  /** Published program names for this lender, so re-uploads keep stable names (D-098). */
  publishedProgramNames(lenderId: string): Promise<string[]>;
  /** One extraction with lookup tools (D-036, D-042). */
  extract(input: { doc: ExtractionDocument; fields: readonly PromptField[] }): Promise<ExtractionResult>;
  /** The read-back check, with the model that extracted the policy (D-044). */
  verify(policy: Policy, vocab: RenderVocabulary, model: string): Promise<Verdict[]>;
  saveDraft(input: DraftInput): Promise<SavedDraft>;
};
