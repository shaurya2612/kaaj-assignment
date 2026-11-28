/** Shared helpers for pgvector queries (D-037). */
import { sql, type SQL } from 'drizzle-orm';

/** `column IN (a, b, …)` for a list of values (Drizzle expands arrays into separate parameters). */
export const inList = (column: SQL, values: readonly string[]): SQL =>
  values.length ? sql`${column} IN (${sql.join(values.map((v) => sql`${v}`), sql`, `)})` : sql`false`;

/** A query vector as a halfvec literal. */
export const halfvecParam = (vector: readonly number[]): SQL => sql`${`[${vector.join(',')}]`}::halfvec`;

/** Merges ranked lists by reciprocal rank (a key near the top of any list rises); best first. */
export function mergeByRank<T>(lists: readonly (readonly T[])[], keyOf: (item: T) => string): T[] {
  const score = new Map<string, { item: T; score: number }>();
  for (const list of lists) {
    list.forEach((item, i) => {
      const k = keyOf(item);
      const entry = score.get(k) ?? { item, score: 0 };
      entry.score += 1 / (61 + i);
      score.set(k, entry);
    });
  }
  return [...score.values()].sort((a, b) => b.score - a.score).map((e) => e.item);
}
