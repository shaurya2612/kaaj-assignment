/**
 * Candidate fields for a lender requirement (D-036, D-037). The model searches with the lender's own
 * words and its own description written with the PDF in view; the two rankings are merged. An exact
 * label match always comes first. Core, extended and derived fields are all searchable; a draft's
 * provisional questions are not (D-056).
 */
import { normalizeTerm, type Embedder, type FieldTier, type InputType } from '@lender-match/core';
import { sql } from 'drizzle-orm';
import type { Database } from '../client';
import { fieldDefinitions } from '../schema';
import { halfvecParam, inList, mergeByRank } from './vector-sql';

export type FieldQuery = { phrase: string; description?: string | null };
export type FieldMatch = {
  key: string;
  label: string;
  question: string;
  tier: FieldTier;
  inputType: InputType;
  exact: boolean;
  /** 1 for an exact label match, otherwise the best cosine similarity. */
  score: number;
};

const COLUMNS = sql`key, label, question, tier, input_type AS "inputType"`;

async function nearest(db: Database, vector: number[], limit: number): Promise<FieldMatch[]> {
  const v = halfvecParam(vector);
  const rows = await db.execute<FieldMatch>(sql`
    SELECT ${COLUMNS}, false AS exact, 1 - (embedding <=> ${v}) AS score
    FROM ${fieldDefinitions} WHERE embedding IS NOT NULL AND status = 'active' ORDER BY embedding <=> ${v} LIMIT ${limit}`);
  return rows.map((r) => ({ ...r, score: Math.round(Number(r.score) * 1000) / 1000 }));
}

/** Up to `limit` candidates per query, in query order. */
export async function searchFields(
  db: Database,
  embedder: Embedder,
  queries: readonly FieldQuery[],
  limit = 8,
): Promise<{ query: FieldQuery; matches: FieldMatch[] }[]> {
  if (!queries.length) return [];
  const texts = queries.flatMap((q) => [q.phrase, q.description].filter((t): t is string => !!t));
  const labels = [...new Set(queries.map((q) => normalizeTerm(q.phrase)))];
  const [vectors, exact] = await Promise.all([
    embedder.embed(texts),
    db.execute<FieldMatch & { label_normalized: string }>(
      sql`SELECT ${COLUMNS}, true AS exact, 1 AS score, label_normalized FROM ${fieldDefinitions} WHERE status = 'active' AND ${inList(sql`label_normalized`, labels)}`,
    ),
  ]);
  let next = 0;
  return Promise.all(
    queries.map(async (query) => {
      const own = [vectors[next++]!, ...(query.description ? [vectors[next++]!] : [])];
      const lists = await Promise.all(own.map((v) => nearest(db, v, limit)));
      const best = new Map<string, number>();
      lists.flat().forEach((m) => best.set(m.key, Math.max(best.get(m.key) ?? 0, m.score)));
      const merged = mergeByRank(lists, (m) => m.key).map((m) => ({ ...m, score: best.get(m.key)! }));
      const hit = exact.filter((e) => e.label_normalized === normalizeTerm(query.phrase)).map(({ label_normalized: _l, ...m }) => m);
      const matches = [...hit, ...merged.filter((m) => !hit.some((h) => h.key === m.key))].slice(0, limit);
      return { query, matches };
    }),
  );
}
