/**
 * The exact text embedded for each code and field (D-037). One place builds it, so the stored
 * hash always matches what was embedded and a change to any part of it triggers re-embedding.
 */
import { createHash } from 'node:crypto';
import type { TaxonomyKind } from '../enums';

/** The embedding model and its vector size (D-037). Vectors from different models are never compared. */
export const EMBEDDING_MODEL = 'text-embedding-3-large';
export const EMBEDDING_DIMENSIONS = 3072;

export type EmbeddableCode = {
  kind: TaxonomyKind;
  label: string;
  description: string | null;
  synonyms: readonly string[];
};

export type EmbeddableField = { label: string; question: string; helpText: string | null };

/** `"equipment: Class 8 truck (tractor). Heavy road tractors…. Also called: Semi, Tractor"` */
export function codeEmbeddingText(code: EmbeddableCode): string {
  const parts = [`${code.kind}: ${code.label}`];
  if (code.description) parts.push(code.description);
  // Sorted, so the text (and its hash) doesn't depend on the order synonyms were added in.
  const synonyms = [...code.synonyms].sort((a, b) => a.localeCompare(b));
  if (synonyms.length) parts.push(`Also called: ${synonyms.join(', ')}`);
  return parts.map(stripFinalPeriod).join('. ');
}

/** `"Largest comparable business credit. What is the largest …?. The original amount…"` */
export function fieldEmbeddingText(field: EmbeddableField): string {
  return [field.label, field.question, field.helpText].filter((p): p is string => !!p).map(stripFinalPeriod).join('. ');
}

/** sha256 of the embedded text; stored next to the vector to detect stale embeddings. */
export const embeddingTextHash = (text: string): string => createHash('sha256').update(text).digest('hex');

const stripFinalPeriod = (s: string) => s.trim().replace(/\.$/, '');

/** Turns texts into vectors, in the same order (D-037). Implemented with OpenAI in packages/ingestion. */
export type Embedder = { model: string; embed(texts: readonly string[]): Promise<number[][]> };
