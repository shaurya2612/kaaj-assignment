import { Policy } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import { policyOf, rule, seedVocabulary } from '../../../../test/policies';
import { parkUnknownFields } from '../park-unknown-fields';

describe('parkUnknownFields', () => {
  it('turns a rule on an unknown field into an unmapped field clause (D-049)', () => {
    const policy = policyOf([
      rule({ operator: 'min', field: 'guarantor.fico', value: 700 }, 'Minimum FICO 700'),
      rule({ operator: 'is_true', field: 'deal.has_down_payment', message: 'Down payment required' }, '10% down required'),
    ]);
    const parked = parkUnknownFields(policy, seedVocabulary);
    expect(parked.rules.map((r) => r.field)).toEqual(['guarantor.fico']);
    expect(parked.unmapped).toEqual([
      {
        source: { page: 1, quote: '10% down required' },
        reason: 'Extraction used "deal.has_down_payment", which isn\'t a field in the catalog: Down payment required.',
        category: 'unmapped',
        kind: 'field',
        term: 'deal.has_down_payment',
        candidatesConsidered: [],
        fairLendingConcern: null,
      },
    ]);
    expect(Policy.safeParse(parked).success).toBe(true);
  });

  it('leaves a policy with only known fields, and rules without a field, unchanged', () => {
    const policy = policyOf([
      rule({ operator: 'min', field: 'guarantor.fico', value: 700 }),
      rule({ operator: 'require_docs', value: { documents: ['Invoice'] }, severity: 'doc_requirement', message: 'Docs' }),
    ]);
    expect(parkUnknownFields(policy, seedVocabulary)).toBe(policy);
  });
});
