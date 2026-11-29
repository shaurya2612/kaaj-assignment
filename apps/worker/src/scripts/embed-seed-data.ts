/**
 * Regenerates packages/db/seed-data/embeddings.json for any seed code or field whose text changed
 * (D-037). Needs OPENAI_API_KEY. Usage: pnpm seed:embed
 */
import { EMBEDDING_MODEL } from '@lender-match/core';
import { loadStartingData, readSeedEmbeddings, seedTargets, seedVector, staleSeedTargets, targetId, writeSeedEmbeddings } from '@lender-match/db';
import { createOpenAIEmbedder } from '@lender-match/ingestion';

const targets = seedTargets(loadStartingData());
const file = readSeedEmbeddings();
const stale = staleSeedTargets(targets, file, EMBEDDING_MODEL);
console.log(`${targets.length} seed codes and fields; ${stale.length} need new vectors.`);

const fresh = new Map<string, number[]>();
if (stale.length) {
  const vectors = await createOpenAIEmbedder().embed(stale.map((t) => t.text));
  stale.forEach((t, i) => fresh.set(targetId(t), vectors[i]!));
}
writeSeedEmbeddings(targets, (t) => fresh.get(targetId(t)) ?? seedVector(file, t)!, EMBEDDING_MODEL);
console.log('Wrote packages/db/seed-data/embeddings.json');
