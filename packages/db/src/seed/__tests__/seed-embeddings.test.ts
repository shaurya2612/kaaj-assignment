import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EMBEDDING_MODEL } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import { fieldTarget, targetId } from '../../embeddings/targets';
import { readSeedEmbeddings, seedTargets, seedVector, staleSeedTargets, writeSeedEmbeddings } from '../seed-embeddings';
import { loadStartingData } from '../starting-data';

const fico = fieldTarget({ key: 'guarantor.fico', label: 'FICO', question: 'Score?', helpText: null });
const amount = fieldTarget({ key: 'loan.amount', label: 'Amount', question: 'How much?', helpText: null });

describe('seed embeddings file', () => {
  it('round-trips vectors through the file, and only returns ones whose text still matches', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'emb-')), 'embeddings.json');
    writeSeedEmbeddings([fico], () => [0.5, -0.25], 'm', file);
    const read = readSeedEmbeddings(file);
    expect(seedVector(read, fico)).toEqual([0.5, -0.25]);
    expect(seedVector(read, { ...fico, hash: 'changed' })).toBeNull();
  });

  it('reports targets that are missing, changed, or from another model', () => {
    const file = { model: 'm', vectors: { [targetId(fico)]: { hash: fico.hash, vector: '' } } };
    expect(staleSeedTargets([fico, amount], file, 'm')).toEqual([amount]);
    expect(staleSeedTargets([fico], file, 'other-model')).toEqual([fico]);
    expect(staleSeedTargets([fico], null, 'm')).toEqual([fico]);
  });
});

describe('the committed seed embeddings (packages/db/seed-data/embeddings.json)', () => {
  it('are current for every seed code and field; run `pnpm seed:embed` after changing seed text', () => {
    const stale = staleSeedTargets(seedTargets(loadStartingData()), readSeedEmbeddings(), EMBEDDING_MODEL);
    expect(stale.map(targetId)).toEqual([]);
  });
});
