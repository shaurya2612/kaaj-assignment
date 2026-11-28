/**
 * What gets embedded (D-037): one target per taxonomy code and per field, with the exact text and
 * its hash. Built the same way from seed data and from database rows, so their hashes agree.
 */
import { codeEmbeddingText, embeddingTextHash, fieldEmbeddingText, type TaxonomyKind } from '@lender-match/core';

export type EmbeddingTargetKind = TaxonomyKind | 'field';
export type EmbeddingTarget = { kind: EmbeddingTargetKind; key: string; text: string; hash: string };

/** `industry:otr_trucking`, `equipment:forklift`, `field:guarantor.fico`. */
export const targetId = (t: Pick<EmbeddingTarget, 'kind' | 'key'>): string => `${t.kind}:${t.key}`;

export type CodeSource = { kind: TaxonomyKind; code: string; label: string; description: string | null; synonyms: readonly string[] };
export type FieldSource = { key: string; label: string; question: string; helpText: string | null };

export function codeTarget(c: CodeSource): EmbeddingTarget {
  const text = codeEmbeddingText({ kind: c.kind, label: c.label, description: c.description, synonyms: c.synonyms });
  return { kind: c.kind, key: c.code, text, hash: embeddingTextHash(text) };
}

export function fieldTarget(f: FieldSource): EmbeddingTarget {
  const text = fieldEmbeddingText({ label: f.label, question: f.question, helpText: f.helpText });
  return { kind: 'field', key: f.key, text, hash: embeddingTextHash(text) };
}
