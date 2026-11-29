/**
 * Keeps every code and field's vector current (D-037). Finds rows whose vector is missing, was made
 * by another model, or no longer matches the text it was built from, and re-embeds just those.
 * Called after any write to codes, synonyms or fields, so new and edited items are always searchable.
 */
import type { Embedder } from '@lender-match/core';
import { eq, sql } from 'drizzle-orm';
import type { Database } from '../client';
import { equipmentTypes, fieldDefinitions, industries, taxonomyTerms } from '../schema';
import { codeTarget, fieldTarget, type EmbeddingTarget } from './targets';

const BATCH = 100;
type Stored = { embeddingModel: string | null; embeddingTextHash: string | null; hasEmbedding: boolean };
const isStale = (row: Stored, t: EmbeddingTarget, model: string) =>
  !row.hasEmbedding || row.embeddingModel !== model || row.embeddingTextHash !== t.hash;

type StoredRow = { embedding_model: string | null; embedding_text_hash: string | null; has_embedding: boolean };
const STORED = sql`embedding_model, embedding_text_hash, embedding IS NOT NULL AS has_embedding`;
const storedOf = (r: StoredRow): Stored => ({
  embeddingModel: r.embedding_model,
  embeddingTextHash: r.embedding_text_hash,
  hasEmbedding: r.has_embedding,
});

/** Every target as the database currently describes it, with what's stored for it. */
export async function currentTargets(db: Database): Promise<{ target: EmbeddingTarget; stored: Stored }[]> {
  const synonyms = await db.execute<{ kind: string; code: string; term: string }>(sql`
    SELECT kind, coalesce(industry_code, equipment_code) AS code, term
    FROM ${taxonomyTerms} WHERE source <> 'label' ORDER BY term`);
  const synonymsOf = (kind: string, code: string) => synonyms.filter((s) => s.kind === kind && s.code === code).map((s) => s.term);

  type CodeRow = StoredRow & { code: string; label: string; description: string | null };
  const codes = async (kind: 'industry' | 'equipment') => {
    const table = kind === 'industry' ? industries : equipmentTypes;
    const rows = await db.execute<CodeRow>(sql`SELECT code, label, description, ${STORED} FROM ${table}`);
    return rows.map((r) => ({
      target: codeTarget({ kind, code: r.code, label: r.label, description: r.description, synonyms: synonymsOf(kind, r.code) }),
      stored: storedOf(r),
    }));
  };
  type FieldRow = StoredRow & { key: string; label: string; question: string; help_text: string | null };
  const fields = await db.execute<FieldRow>(sql`SELECT key, label, question, help_text, ${STORED} FROM ${fieldDefinitions}`);
  return [
    ...(await codes('industry')),
    ...(await codes('equipment')),
    ...fields.map((r) => ({ target: fieldTarget({ key: r.key, label: r.label, question: r.question, helpText: r.help_text }), stored: storedOf(r) })),
  ];
}

/** Writes a vector, with the model and text hash it came from. */
export async function saveEmbedding(db: Database, target: EmbeddingTarget, vector: number[], model: string): Promise<void> {
  const values = { embedding: vector, embeddingModel: model, embeddingTextHash: target.hash };
  if (target.kind === 'industry') await db.update(industries).set(values).where(eq(industries.code, target.key));
  else if (target.kind === 'equipment') await db.update(equipmentTypes).set(values).where(eq(equipmentTypes.code, target.key));
  else await db.update(fieldDefinitions).set(values).where(eq(fieldDefinitions.key, target.key));
}

/** Re-embeds every stale target, in batches. Returns how many were refreshed. */
export async function refreshEmbeddings(db: Database, embedder: Embedder): Promise<number> {
  const stale = (await currentTargets(db)).filter((r) => isStale(r.stored, r.target, embedder.model)).map((r) => r.target);
  for (let i = 0; i < stale.length; i += BATCH) {
    const batch = stale.slice(i, i + BATCH);
    const vectors = await embedder.embed(batch.map((t) => t.text));
    for (const [k, t] of batch.entries()) await saveEmbedding(db, t, vectors[k]!, embedder.model);
  }
  return stale.length;
}
