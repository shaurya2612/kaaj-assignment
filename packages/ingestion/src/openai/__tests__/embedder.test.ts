import { EMBEDDING_DIMENSIONS } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import { createOpenAIEmbedder, type EmbeddingsClient } from '../embedder';

const fakeClient = (dims = EMBEDDING_DIMENSIONS) => {
  const calls: string[][] = [];
  const client = {
    embeddings: {
      create: async ({ input }: { input: string[] }) => {
        calls.push(input);
        // Returned out of order, as the API is allowed to; each vector encodes its input's length.
        const data = input.map((t, index) => ({ index, embedding: Array(dims).fill(t.length) })).reverse();
        return { data };
      },
    },
  } as unknown as EmbeddingsClient;
  return { client, calls };
};

describe('createOpenAIEmbedder', () => {
  it('returns one vector per text, in input order, using the configured model', async () => {
    const { client } = fakeClient();
    const embedder = createOpenAIEmbedder(client, 'text-embedding-3-large');
    const vectors = await embedder.embed(['a', 'bbb']);
    expect(embedder.model).toBe('text-embedding-3-large');
    expect(vectors.map((v) => v[0])).toEqual([1, 3]);
  });

  it('splits large inputs into batches', async () => {
    const { client, calls } = fakeClient();
    await createOpenAIEmbedder(client).embed(Array.from({ length: 300 }, (_, i) => `t${i}`));
    expect(calls.map((c) => c.length)).toEqual([256, 44]);
  });

  it('rejects vectors of the wrong size, so a model mix-up never reaches the database', async () => {
    const { client } = fakeClient(1536);
    await expect(createOpenAIEmbedder(client).embed(['a'])).rejects.toThrow(/expected 3072 dimensions/);
  });
});
