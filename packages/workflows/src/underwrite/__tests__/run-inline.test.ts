import { FieldDefinition, Policy } from '@lender-match/core';
import type { PublishedPolicyRecord } from '@lender-match/db';
import { describe, expect, it, vi } from 'vitest';
import { createPolicyCache } from '../policy-cache';
import { runUnderwriteInline } from '../run-inline';
import { IncompleteApplicationError } from '../steps';
import type { UnderwriteDeps } from '../types';

const catalog = [
  FieldDefinition.parse({ key: 'business.start_date', label: 'Start date', question: 'Start?', inputType: 'date', tier: 'core', scope: 'profile' }),
  FieldDefinition.parse({ key: 'guarantor.fico', label: 'Credit score', question: 'FICO?', inputType: 'number', tier: 'core', scope: 'profile' }),
];

const record = (id: string, minFico: number): PublishedPolicyRecord => ({
  lenderId: id,
  lenderName: id,
  lenderSlug: id,
  policyVersionId: `v-${id}`,
  publishedAt: new Date(),
  fieldImpact: {},
  policy: Policy.parse({
    lender: { slug: id, name: id },
    programs: [],
    rules: [{ program: null, operator: 'min', field: 'guarantor.fico', value: minFico, severity: 'hard', source: { page: 1, quote: `FICO ${minFico}` } }],
  }),
});

function setup(answers: Record<string, unknown>) {
  const cache = createPolicyCache();
  let features: Record<string, unknown> | null = null;
  const policies = [record('north', 700), record('south', 750)];
  const deps: UnderwriteDeps = {
    runs: {
      get: vi.fn(async () => ({ id: 'run-1', asOf: new Date('2026-11-29'), features }) as never),
      setStatus: vi.fn(async () => {}),
      saveFeatures: vi.fn(async (_id, f) => void (features = f)),
      incrementCompleted: vi.fn(async () => {}),
    },
    results: { upsertBatch: vi.fn(async () => {}) },
    applications: { get: vi.fn(async () => ({ id: 'app-1', answers }) as never) },
    loadCatalog: vi.fn(async () => ({ catalog, taxonomy: { industries: [], equipmentTypes: [] } })),
    loadPublishedPolicies: vi.fn(async (ids?: readonly string[]) => (ids ? policies.filter((p) => ids.includes(p.lenderId)) : policies)),
    compilePolicy: (r) => cache.compile(r),
    taxonomyIndex: (t) => cache.taxonomyIndex(t),
  };
  return { deps, input: { runId: 'run-1', applicationId: 'app-1' } };
}

describe('runUnderwriteInline', () => {
  it('runs every step in order and saves one result per published lender', async () => {
    const { deps, input } = setup({ 'business.start_date': '2020-01-01', 'guarantor.fico': 720 });
    expect(await runUnderwriteInline(deps, input)).toEqual({ completed: true, failedCount: 0 });

    const saved = vi.mocked(deps.results.upsertBatch).mock.calls.flatMap(([, rows]) => rows);
    expect(saved.map((r) => [r.lenderId, r.status])).toEqual([
      ['north', 'eligible'],
      ['south', 'ineligible'],
    ]);
    expect(deps.runs.setStatus).toHaveBeenLastCalledWith('run-1', 'completed');
  });

  it('marks the run failed with the plain message when answers are missing', async () => {
    const { deps, input } = setup({ 'business.start_date': '2020-01-01' });
    await expect(runUnderwriteInline(deps, input)).rejects.toBeInstanceOf(IncompleteApplicationError);
    expect(deps.runs.setStatus).toHaveBeenLastCalledWith('run-1', 'failed', {
      error: '1 answer is missing: Credit score. Answer it, then check lenders again.',
    });
    expect(deps.results.upsertBatch).not.toHaveBeenCalled();
  });
});
