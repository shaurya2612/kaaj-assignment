import { Policy } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import { clauseRows, programRows, ruleRows } from '../policy-rows';

const policy = Policy.parse({
  lender: { slug: 'x', name: 'X' },
  programs: [{ key: 'gold', name: 'Gold', rank: 1, rateNote: 'From 7%', source: { page: 1, quote: 'Gold tier' } }],
  rules: [
    { program: 'gold', operator: 'min', field: 'guarantor.fico', value: 720, severity: 'hard', source: { page: 1, quote: 'FICO 720' } },
    { program: null, operator: 'manual', field: null, severity: 'manual_check', message: 'Credit approval' },
  ],
  unmapped: [{ source: { page: 2, quote: 'Member FDIC' }, reason: 'disclosure', category: 'not_a_requirement', kind: 'boilerplate' }],
});

describe('programRows', () => {
  it('keeps the key and splits the source into page and quote', () => {
    expect(programRows(policy, 'v')).toEqual([
      { policyVersionId: 'v', key: 'gold', name: 'Gold', rank: 1, appliesWhen: null, description: null, rateNote: 'From 7%', sourcePage: 1, sourceQuote: 'Gold tier' },
    ]);
  });
});

describe('ruleRows', () => {
  it('points each rule at its program row and numbers rules in document order', () => {
    const rows = ruleRows(policy, 'v', new Map([['gold', 'p-1']]));
    expect(rows.map((r) => [r.position, r.programId, r.operator, r.sourcePage, r.sourceQuote])).toEqual([
      [0, 'p-1', 'min', 1, 'FICO 720'],
      [1, null, 'manual', null, null],
    ]);
    expect(rows[0]).toMatchObject({ value: 720, reviewStatus: 'pending', whenMissing: 'unknown', flags: [], terms: [] });
  });

  it('refuses a rule whose program was not saved', () => {
    expect(() => ruleRows(policy, 'v', new Map())).toThrow('unknown program "gold"');
  });
});

describe('clauseRows', () => {
  it('keeps category, kind and order', () => {
    expect(clauseRows(policy, 'v')).toEqual([
      {
        policyVersionId: 'v',
        position: 0,
        sourcePage: 2,
        sourceQuote: 'Member FDIC',
        reason: 'disclosure',
        category: 'not_a_requirement',
        kind: 'boilerplate',
        term: null,
        candidatesConsidered: [],
        fairLendingConcern: null,
      },
    ]);
  });
});
