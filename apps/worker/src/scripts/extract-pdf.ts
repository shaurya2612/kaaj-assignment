/**
 * One extraction outside Hatchet, shared by `pnpm extract` and `pnpm eval:extraction --live`: store
 * the PDF, read its page text, refresh search vectors, and run the model with database-backed lookup
 * tools. Nothing is saved as a draft.
 */
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { browseTaxonomy, createDocumentRepo, type Database, fieldDefinitions, listFields, refreshEmbeddings, searchFields, searchTaxonomy } from '@lender-match/db';
import { createLocalStorage, createOpenAIEmbedder, extractDocumentText, runExtraction, storageDirFromEnv, storeDocument } from '@lender-match/ingestion';
import OpenAI from 'openai';

export type ExtractOptions = { lender?: string | null; effort?: 'low' | 'medium' | 'high'; model?: string };

export async function extractPdf(db: Database, file: string, opts: ExtractOptions = {}, log: (line: string) => void = () => {}) {
  const deps = { repo: createDocumentRepo(db), storage: createLocalStorage(storageDirFromEnv()) };
  const bytes = new Uint8Array(readFileSync(file));
  const { document } = await storeDocument(deps, { filename: basename(file), bytes });
  const { pages } = await extractDocumentText(deps, document.id);
  const embedder = createOpenAIEmbedder();
  const client = new OpenAI();
  const refreshed = await refreshEmbeddings(db, embedder);
  const fields = await db.select().from(fieldDefinitions);
  log(`${basename(file)}: ${pages.length} page(s); ${fields.length} fields; ${refreshed} vectors refreshed. Extracting…`);
  const result = await runExtraction(
    {
      client,
      tools: {
        searchTaxonomy: (q) => searchTaxonomy(db, embedder, q),
        browseTaxonomy: (kind, parent) => browseTaxonomy(db, kind, parent),
        searchFields: (q) => searchFields(db, embedder, q),
        listFields: (group) => listFields(db, group),
      },
      options: { ...(opts.effort ? { reasoningEffort: opts.effort } : {}), ...(opts.model ? { model: opts.model } : {}) },
    },
    { doc: { filename: basename(file), pdf: bytes, pages, lenderName: opts.lender ?? null }, fields },
  );
  return { result, pages, client };
}
