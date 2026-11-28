/** The OpenAI implementation of core's Embedder (D-037). */
import { EMBEDDING_DIMENSIONS, EMBEDDING_MODEL, type Embedder } from '@lender-match/core';
import OpenAI from 'openai';

/** OpenAI accepts up to 2,048 inputs per request; smaller batches keep requests well under limits. */
const BATCH = 256;

/** Only the part of the OpenAI client the embedder uses, so tests can pass a fake. */
export type EmbeddingsClient = Pick<OpenAI, 'embeddings'>;

export function createOpenAIEmbedder(client: EmbeddingsClient = new OpenAI(), model = EMBEDDING_MODEL): Embedder {
  return {
    model,
    async embed(texts) {
      const out: number[][] = [];
      for (let i = 0; i < texts.length; i += BATCH) {
        const res = await client.embeddings.create({ model, input: texts.slice(i, i + BATCH) as string[] });
        const ordered = [...res.data].sort((a, b) => a.index - b.index).map((d) => d.embedding);
        for (const v of ordered) {
          if (v.length !== EMBEDDING_DIMENSIONS) throw new Error(`expected ${EMBEDDING_DIMENSIONS} dimensions from ${model}, got ${v.length}`);
        }
        out.push(...ordered);
      }
      return out;
    },
  };
}
