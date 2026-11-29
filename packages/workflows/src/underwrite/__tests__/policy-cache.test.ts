import { Policy } from '@lender-match/core';
import type { PublishedPolicyRecord } from '@lender-match/db';
import { describe, expect, it } from 'vitest';
import { createPolicyCache } from '../policy-cache';

const sampleRecord = (versionId: string): PublishedPolicyRecord => ({
  lenderId: 'l1',
  lenderName: 'Acme',
  lenderSlug: 'acme',
  policyVersionId: versionId,
  publishedAt: new Date(),
  fieldImpact: {},
  policy: Policy.parse({
    lender: { slug: 'acme', name: 'Acme' },
    programs: [{ key: 'a', name: 'Tier A', rank: 1 }],
    rules: [{ program: 'a', operator: 'min', field: 'guarantor.fico', value: 700, severity: 'hard' }],
  }),
});

describe('createPolicyCache', () => {
  it('caches precompiled policies by policyVersionId and caches taxonomy indexes', () => {
    const cache = createPolicyCache();
    const rec = sampleRecord('v1');
    const first = cache.compile(rec);
    const second = cache.compile(rec);
    expect(second).toBe(first);
    expect(cache.size()).toBe(1);

    const tax = {
      industries: [{ code: 'trucking', label: 'Trucking', parent: null, synonyms: [], description: null }],
      equipmentTypes: [],
    };
    const idx1 = cache.taxonomyIndex(tax);
    const idx2 = cache.taxonomyIndex(tax);
    expect(idx2).toBe(idx1);
  });
});
