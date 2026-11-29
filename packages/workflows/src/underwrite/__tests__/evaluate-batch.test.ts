import { FieldDefinition, Policy } from '@lender-match/core';
import type { PublishedPolicyRecord } from '@lender-match/db';
import { describe, expect, it, vi } from 'vitest';
import { createPolicyCache } from '../policy-cache';
import { evaluateBatchStep } from '../evaluate-batch';
import type { UnderwriteDeps } from '../types';

const ficoField = FieldDefinition.parse({
  key: 'guarantor.fico',
  label: 'FICO',
  question: 'FICO?',
  inputType: 'number',
  tier: 'core',
  scope: 'profile',
});

const lenderRecord: PublishedPolicyRecord = {
  lenderId: 'l-citizens',
  lenderName: 'Citizens Bank',
  lenderSlug: 'citizens-bank',
  policyVersionId: 'v-citizens',
  publishedAt: new Date(),
  fieldImpact: {},
  policy: Policy.parse({
    lender: { slug: 'citizens-bank', name: 'Citizens Bank' },
    programs: [{ key: 't1', name: 'Tier 1', rank: 1 }],
    rules: [{ program: 't1', operator: 'min', field: 'guarantor.fico', value: 700, severity: 'hard' }],
  }),
};

function makeDeps() {
  const cache = createPolicyCache();
  const upserted: unknown[] = [];
  const deps: UnderwriteDeps = {
    runs: {
      get: vi.fn(async () => ({ id: 'run-1', asOf: new Date('2026-11-29'), features: { 'guarantor.fico': 730 } }) as never),
      setStatus: vi.fn(async () => {}),
      saveFeatures: vi.fn(async () => {}),
      incrementCompleted: vi.fn(async () => {}),
    },
    results: { upsertBatch: vi.fn(async (_runId, rows) => void upserted.push(...rows)) },
    applications: { get: vi.fn() as never },
    loadCatalog: vi.fn(async () => ({ catalog: [ficoField], taxonomy: { industries: [], equipmentTypes: [] } })),
    loadPublishedPolicies: vi.fn(async () => [lenderRecord]),
    compilePolicy: (r) => cache.compile(r),
    taxonomyIndex: (t) => cache.taxonomyIndex(t),
  };
  return { deps, upserted };
}

describe('evaluateBatchStep', () => {
  it('supports failOnceLender on attempt 0, succeeds on retry 1, and always throws for alwaysFailLender', async () => {
    const { deps, upserted } = makeDeps();
    const input = { runId: 'run-1', applicationId: 'app-1', lenderIds: ['l-citizens'], failOnceLender: 'citizens-bank' };

    await expect(evaluateBatchStep(deps, input, 0)).rejects.toThrow('Simulated transient failure');
    expect(await evaluateBatchStep(deps, input, 1)).toEqual({ lenderIds: ['l-citizens'] });
    expect(upserted).toHaveLength(1);
    expect(upserted[0]).toMatchObject({ lenderId: 'l-citizens', status: 'eligible', eligible: true });
    expect(deps.runs.incrementCompleted).toHaveBeenCalledWith('run-1', 1);

    await expect(
      evaluateBatchStep(deps, { ...input, failOnceLender: null, alwaysFailLender: 'citizens-bank' }, 2),
    ).rejects.toThrow('Simulated failure');
  });
});
