import { compilePolicy, FieldDefinition, Policy } from '@lender-match/core';
import type { LatestLenderResultRow } from '@lender-match/db';
import { describe, expect, it, vi } from 'vitest';
import { createPolicyCache } from '../../underwrite/policy-cache';
import { fanOutRecheckStep, planRecheckStep, recheckBatchStep } from '../steps';
import type { RecheckDeps } from '../types';

const catalog = [
  FieldDefinition.parse({ key: 'guarantor.fico', label: 'FICO', question: 'FICO?', inputType: 'number', tier: 'core', scope: 'profile' }),
  FieldDefinition.parse({ key: 'equipment.mileage', label: 'Mileage', question: 'Mileage?', inputType: 'number', tier: 'extended', scope: 'deal' }),
];

const v1 = Policy.parse({
  lender: { slug: 'citizens', name: 'Citizens' },
  programs: [{ key: 't1', name: 'Tier 1', rank: 1 }],
  rules: [{ program: 't1', operator: 'max', field: 'equipment.mileage', value: 350000, severity: 'hard' }],
});
const v2 = Policy.parse({
  ...v1,
  rules: [{ program: 't1', operator: 'max', field: 'equipment.mileage', value: 250000, severity: 'hard' }],
});

describe('recheck-lender steps', () => {
  it('carries over unaffected apps and re-evaluates affected ones in batches', async () => {
    const cache = createPolicyCache();
    let runSeq = 0;
    const saved: { runId: string; rows: unknown[] }[] = [];
    const prevResult: LatestLenderResultRow = {
      id: 'm1',
      runId: 'r0',
      lenderId: 'l-cit',
      policyVersionId: 'v1',
      status: 'needs_info',
      eligible: false,
      summary: 'Needs mileage',
      bestProgramKey: null,
      bestConfirmed: null,
      pendingProgramKey: 't1',
      pendingBetter: null,
      fitScore: 50,
      provisional: true,
      criteria: [],
      missingFields: ['equipment.mileage'],
      alsoAsks: [],
      alsoNoted: [],
      carriedFromVersionId: null,
      error: null,
      createdAt: new Date(),
    };

    const claimed = new Map<string, { id: string; status: string; completedLenders: number; asOf: Date }>();
    const deps: RecheckDeps = {
      runs: {
        claimRecheckRun: vi.fn(async ({ applicationId, versionId, asOf }) => {
          const key = `${applicationId}:${versionId}`;
          const existing = claimed.get(key);
          if (existing) return { run: existing, created: false } as never;
          const run = { id: `recheck-${++runSeq}`, status: 'queued', completedLenders: 0, asOf };
          claimed.set(key, run);
          return { run, created: true } as never;
        }),
        saveFeatures: vi.fn(async () => {}),
        setStatus: vi.fn(async (id: string, status: string) => {
          for (const run of claimed.values()) if (run.id === id) run.status = status;
        }),
        incrementCompleted: vi.fn(async (id: string, delta: number) => {
          for (const run of claimed.values()) if (run.id === id) run.completedLenders += delta;
        }),
      },
      results: { upsertBatch: vi.fn(async (runId, rows) => void saved.push({ runId, rows })) },
      loadCatalog: vi.fn(async () => ({ catalog, taxonomy: { industries: [], equipmentTypes: [] } })),
      loadVersionPolicy: vi.fn(async (id) => (id === 'v1' ? v1 : v2)),
      listOpenSubmitted: vi.fn(async () => [
        { id: 'app-truck', businessId: 'b1', answers: { 'equipment.mileage': 300000 } },
        { id: 'app-other', businessId: 'b2', answers: {} },
      ]),
      listLatestResults: vi.fn(async () => new Map([['app-truck', prevResult], ['app-other', prevResult]])),
      compilePolicy: (_vid, p) => compilePolicy(p),
      taxonomyIndex: (t) => cache.taxonomyIndex(t),
    };

    const plan = await planRecheckStep(deps, { lenderId: 'l-cit', versionId: 'v2', previousVersionId: 'v1' });
    expect(plan).toEqual({ toRecheck: ['app-truck'], carriedOver: 1 });
    expect(saved[0]!.rows[0]).toMatchObject({ policyVersionId: 'v2', carriedFromVersionId: 'v1' });

    const fan = await fanOutRecheckStep(
      { lenderId: 'l-cit', versionId: 'v2', previousVersionId: 'v1' },
      plan.toRecheck,
      (batch) => recheckBatchStep(deps, batch),
    );
    expect(fan).toEqual({ total: 1, batches: 1, failedBatches: 0 });
    expect(saved[1]!.rows[0]).toMatchObject({ policyVersionId: 'v2', status: 'ineligible', carriedFromVersionId: null });

    // A retried batch, or a re-delivered publish, finds its finished runs and writes nothing new (D-086).
    await recheckBatchStep(deps, { lenderId: 'l-cit', versionId: 'v2', applicationIds: ['app-truck'] });
    await planRecheckStep(deps, { lenderId: 'l-cit', versionId: 'v2', previousVersionId: 'v1' });
    expect(saved).toHaveLength(2);
    expect(claimed.size).toBe(2);
    expect([...claimed.values()].every((r) => r.status === 'completed' && r.completedLenders === 1)).toBe(true);
  });
});
