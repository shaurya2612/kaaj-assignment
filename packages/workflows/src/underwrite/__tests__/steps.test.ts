import { FieldDefinition, Policy } from '@lender-match/core';
import type { PublishedPolicyRecord } from '@lender-match/db';
import { describe, expect, it, vi } from 'vitest';
import { createPolicyCache } from '../policy-cache';
import {
  deriveFeaturesStep,
  evaluateLendersStep,
  IncompleteApplicationError,
  missingAnswersMessage,
  rankAndPersistStep,
  validateApplicationStep,
} from '../steps';
import { LENDER_ERROR_SUMMARY } from '../to-result-row';
import type { UnderwriteDeps } from '../types';

const catalog = [
  FieldDefinition.parse({ key: 'business.start_date', label: 'Start date', question: 'Start?', inputType: 'date', tier: 'core', scope: 'profile' }),
  FieldDefinition.parse({ key: 'equipment.year', label: 'Model year', question: 'Year?', inputType: 'number', tier: 'core', scope: 'deal' }),
];

const policyRecord = (id: string, slug: string): PublishedPolicyRecord => ({
  lenderId: id,
  lenderName: slug,
  lenderSlug: slug,
  policyVersionId: `v-${slug}`,
  publishedAt: new Date(),
  fieldImpact: {},
  policy: Policy.parse({ lender: { slug, name: slug }, programs: [], rules: [] }),
});

function setup(answers: Record<string, unknown>) {
  const cache = createPolicyCache();
  const deps: UnderwriteDeps = {
    runs: {
      get: vi.fn(async () => ({ id: 'run-1', asOf: new Date('2026-11-29'), features: null }) as never),
      setStatus: vi.fn(async () => {}),
      saveFeatures: vi.fn(async () => {}),
      incrementCompleted: vi.fn(async () => {}),
    },
    results: { upsertBatch: vi.fn(async () => {}) },
    applications: { get: vi.fn(async () => ({ id: 'app-1', answers }) as never) },
    loadCatalog: vi.fn(async () => ({ catalog, taxonomy: { industries: [], equipmentTypes: [] } })),
    loadPublishedPolicies: vi.fn(async () => [policyRecord('l1', 'stearns'), policyRecord('l2', 'falcon')]),
    compilePolicy: (r) => cache.compile(r),
    taxonomyIndex: (t) => cache.taxonomyIndex(t),
  };
  return { deps, input: { runId: 'run-1', applicationId: 'app-1' } };
}

describe('underwrite steps', () => {
  it('throws IncompleteApplicationError when required core fields are missing', async () => {
    const { deps, input } = setup({ 'business.start_date': '2020-01-01' });
    await expect(validateApplicationStep(deps, input)).rejects.toBeInstanceOf(IncompleteApplicationError);
  });

  it('derives features once, fans out batches with allSettled, and persists error rows for failed children', async () => {
    const { deps, input } = setup({ 'business.start_date': '2020-01-01', 'equipment.year': 2021 });
    expect(await validateApplicationStep(deps, input)).toEqual({ valid: true });

    const derived = await deriveFeaturesStep(deps, input);
    expect(derived.totalLenders).toBe(2);
    expect(deps.runs.saveFeatures).toHaveBeenCalledWith(
      'run-1',
      expect.objectContaining({ 'business.years_in_business': 6, 'equipment.age_years': 5 }),
      expect.any(Date),
      2,
    );

    const fanOut = await evaluateLendersStep(
      input,
      derived.targets,
      async (batch) => {
        if (batch.lenderIds.includes('l2')) throw new Error(JSON.stringify({ message: 'falcon down' }));
        return { lenderIds: batch.lenderIds };
      },
      1,
    );
    expect(fanOut.failed).toEqual([{ lenderId: 'l2', policyVersionId: 'v-falcon', error: 'falcon down' }]);

    await rankAndPersistStep(deps, input, fanOut.failed);
    expect(deps.results.upsertBatch).toHaveBeenCalledWith('run-1', [
      expect.objectContaining({ lenderId: 'l2', status: 'error', eligible: false, summary: LENDER_ERROR_SUMMARY, error: 'falcon down' }),
    ]);
    expect(deps.runs.setStatus).toHaveBeenCalledWith('run-1', 'completed');
  });
});

describe('missingAnswersMessage', () => {
  it('names every missing answer in one plain sentence', () => {
    expect(missingAnswersMessage(['Sale-leaseback or cash-out'])).toBe('1 answer is missing: Sale-leaseback or cash-out. Answer it, then check lenders again.');
    expect(missingAnswersMessage(['Recent equipment contracts', 'Sale-leaseback or cash-out', 'Equipment year'])).toBe(
      '3 answers are missing: Recent equipment contracts, Sale-leaseback or cash-out and Equipment year. Answer them, then check lenders again.',
    );
  });
});
