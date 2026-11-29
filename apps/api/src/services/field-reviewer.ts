/**
 * The real check for a reviewer's new question (D-055): the closest existing questions from field
 * search (D-037), then one model call (D-039). After a question is saved, it is embedded so later
 * searches and checks find it.
 */
import { createOpenAIEmbedder, DEFAULT_OPTIONS, reviewNewField, type FieldReview, type OpenAIClient, type ProposedField } from '@lender-match/ingestion';
import { refreshEmbeddings, searchFields, type Database } from '@lender-match/db';
import { ModelUnavailableError } from '../errors';

export type FieldReviewer = {
  review(input: { sentence: string; reason: string | null; field: ProposedField }): Promise<FieldReview>;
  /** Called after a field is saved. */
  saved(): Promise<void>;
};

export function createFieldReviewer(db: Database, client: OpenAIClient, model = DEFAULT_OPTIONS.model): FieldReviewer {
  const embedder = createOpenAIEmbedder(client);
  return {
    async review({ sentence, reason, field }) {
      const [found] = await searchFields(db, embedder, [{ phrase: field.label, description: `${field.question} (for: ${sentence})` }], 6);
      const candidates = (found?.matches ?? []).map(({ key, label, question }) => ({ key, label, question }));
      return reviewNewField(client, model, { sentence, reason, field, candidates });
    },
    async saved() {
      await refreshEmbeddings(db, embedder);
    },
  };
}

/**
 * Creates the real reviewer on first use, so the API starts without an OpenAI key (D-072). Without
 * one, checking a new question answers 503 and everything else works.
 */
export function lazyFieldReviewer(hasKey: boolean, make: () => FieldReviewer): FieldReviewer {
  let real: FieldReviewer | undefined;
  const get = () => {
    if (!hasKey) throw new ModelUnavailableError();
    return (real ??= make());
  };
  return { review: async (input) => get().review(input), saved: async () => (hasKey ? get().saved() : undefined) };
}
