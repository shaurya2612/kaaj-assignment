/**
 * The real dependencies for the ingest-policy steps: Postgres, local file storage, and OpenAI with
 * the database-backed lookup tools (D-036). Created once per worker and shared by all runs.
 */
import { type FieldTier, type InputType } from '@lender-match/core';
import {
  createDocumentRepo,
  createExtractionRunRepo,
  createLenderRepo,
  fieldDefinitions,
  loadCatalogContext,
  refreshEmbeddings,
  saveDraftVersion,
  searchFields,
  searchTaxonomy,
  type Database,
} from '@lender-match/db';
import { createLocalStorage, createOpenAIEmbedder, runExtraction, storageDirFromEnv, verifyRules } from '@lender-match/ingestion';
import OpenAI from 'openai';
import type { IngestDeps } from './types';

export function createIngestDeps(db: Database, client: OpenAI = new OpenAI()): IngestDeps {
  const embedder = createOpenAIEmbedder(client);
  return {
    runs: createExtractionRunRepo(db),
    documents: { repo: createDocumentRepo(db), storage: createLocalStorage(storageDirFromEnv()) },
    async promptFields() {
      const rows = await db.select().from(fieldDefinitions);
      // Only active fields: a draft's provisional questions aren't offered to other extractions (D-056).
      return rows.filter((f) => f.status === 'active' && (f.tier === 'core' || f.tier === 'derived')).map((f) => ({ key: f.key, label: f.label, question: f.question, inputType: f.inputType as InputType, unit: f.unit, tier: f.tier as FieldTier }));
    },
    catalog: () => loadCatalogContext(db),
    lenderName: async (id) => (await createLenderRepo(db).get(id).catch(() => null))?.name ?? null,
    publishedProgramNames: (id) => createLenderRepo(db).publishedProgramNames(id),
    async extract(input) {
      // New codes or fields since the last run need vectors before the tools can find them (D-037).
      await refreshEmbeddings(db, embedder);
      const tools = {
        searchTaxonomy: (q: Parameters<typeof searchTaxonomy>[2]) => searchTaxonomy(db, embedder, q),
        searchFields: (q: Parameters<typeof searchFields>[2]) => searchFields(db, embedder, q),
      };
      return runExtraction({ client, tools }, input);
    },
    verify: (policy, vocab, model) => verifyRules(client, model, policy, vocab),
    saveDraft: (input) => saveDraftVersion(db, input),
  };
}
