/** Column helpers shared by several tables. */
import { EMBEDDING_DIMENSIONS } from '@lender-match/core';
import { type ExtraConfigColumn, halfvec, index, text, timestamp } from 'drizzle-orm/pg-core';

/** Set once when the row is inserted. */
export const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();

/** Set on insert, and refreshed by Drizzle on every update. */
export const updatedAt = () =>
  timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/**
 * A searchable vector (D-037): the embedding, the model that made it, and a hash of the exact text
 * embedded, so a stale or missing vector can be found and refreshed.
 */
export const embeddingColumns = () => ({
  embedding: halfvec({ dimensions: EMBEDDING_DIMENSIONS }),
  embeddingModel: text(),
  embeddingTextHash: text(),
});

/** HNSW index for cosine search over an embedding column. */
export const embeddingIndex = (name: string, column: ExtraConfigColumn) =>
  index(name).using('hnsw', column.op('halfvec_cosine_ops'));
