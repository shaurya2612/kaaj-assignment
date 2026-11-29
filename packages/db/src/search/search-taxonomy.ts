/**
 * Candidate codes for lender wording (D-036, D-037): exact label or synonym matches first (a B-tree
 * lookup on taxonomy_terms), then the nearest codes by meaning (pgvector). No cutoff: the model and
 * the reviewer decide, this only builds the shortlist.
 */
import { normalizeTerm, TAXONOMY_KINDS, type Embedder, type TaxonomyKind } from '@lender-match/core';
import { sql } from 'drizzle-orm';
import type { Database } from '../client';
import { equipmentTypes, industries, taxonomyTerms } from '../schema';
import { halfvecParam, inList } from './vector-sql';

export type TaxonomyQuery = { kind: TaxonomyKind | 'any'; term: string };
export type TaxonomyMatch = {
  kind: TaxonomyKind;
  code: string;
  label: string;
  parent: string | null;
  /** The label or synonym that matched exactly, or null for a match by meaning. */
  matchedTerm: string | null;
  exact: boolean;
  /** 1 for an exact match, otherwise cosine similarity. */
  score: number;
};

const kindsOf = (q: TaxonomyQuery): TaxonomyKind[] => (q.kind === 'any' ? [...TAXONOMY_KINDS] : [q.kind]);
const tableOf = (kind: TaxonomyKind) => (kind === 'industry' ? industries : equipmentTypes);

async function exactMatches(db: Database, queries: readonly TaxonomyQuery[]) {
  const normalized = [...new Set(queries.map((q) => normalizeTerm(q.term)))];
  return db.execute<TaxonomyMatch & { term_normalized: string }>(sql`
    SELECT t.kind, coalesce(i.code, e.code) AS code, coalesce(i.label, e.label) AS label,
           coalesce(i.parent_code, e.parent_code) AS parent, t.term AS "matchedTerm", true AS exact, 1 AS score, t.term_normalized
    FROM ${taxonomyTerms} t
    LEFT JOIN ${industries} i ON i.code = t.industry_code
    LEFT JOIN ${equipmentTypes} e ON e.code = t.equipment_code
    WHERE ${inList(sql`t.term_normalized`, normalized)}`);
}

async function nearest(db: Database, kind: TaxonomyKind, vector: number[], limit: number): Promise<TaxonomyMatch[]> {
  const t = tableOf(kind);
  const v = halfvecParam(vector);
  const rows = await db.execute<TaxonomyMatch>(sql`
    SELECT ${kind}::text AS kind, code, label, parent_code AS parent, NULL AS "matchedTerm", false AS exact,
           1 - (embedding <=> ${v}) AS score
    FROM ${t} WHERE embedding IS NOT NULL ORDER BY embedding <=> ${v} LIMIT ${limit}`);
  return rows.map((r) => ({ ...r, score: Math.round(Number(r.score) * 1000) / 1000 }));
}

/** Up to `limit` candidates per query, in query order; one embedding call for the whole batch. */
export async function searchTaxonomy(
  db: Database,
  embedder: Embedder,
  queries: readonly TaxonomyQuery[],
  limit = 8,
): Promise<{ query: TaxonomyQuery; matches: TaxonomyMatch[] }[]> {
  if (!queries.length) return [];
  const [exact, vectors] = await Promise.all([exactMatches(db, queries), embedder.embed(queries.map((q) => q.term))]);
  return Promise.all(
    queries.map(async (query, i) => {
      const kinds = kindsOf(query);
      const hits = exact.filter((e) => e.term_normalized === normalizeTerm(query.term) && kinds.includes(e.kind));
      const byMeaning = (await Promise.all(kinds.map((k) => nearest(db, k, vectors[i]!, limit)))).flat().sort((a, b) => b.score - a.score);
      const seen = new Set(hits.map((h) => `${h.kind}:${h.code}`));
      const matches = [
        ...hits.map(({ term_normalized: _t, ...m }) => m),
        ...byMeaning.filter((m) => !seen.has(`${m.kind}:${m.code}`)),
      ].slice(0, limit);
      return { query, matches };
    }),
  );
}
