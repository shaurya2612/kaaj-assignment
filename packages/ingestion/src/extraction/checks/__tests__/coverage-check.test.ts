import { describe, expect, it } from 'vitest';
import { loadFixture, policyOf, rule } from '../../../../test/policies';
import { uncoveredClauses, uncoveredText } from '../coverage-check';

const pages = [
  {
    page: 1,
    text: [
      'Acme Capital Credit Guide',
      'Minimum FICO 700.',
      'Maximum amount $250,000 for all deals.',
      'Equipment Age Term',
      '0 – 5 60 months',
      'Over 5 Not offered',
      'No more than two open tax liens and no judgments over',
      '$10,000.',
    ].join('\n'),
  },
];
const lookup = rule(
  { operator: 'lookup', field: 'loan.term_months', value: { dims: ['equipment.age_years'], rows: [{ when: [{ between: [0, 5] }], max: 60 }, { when: [{ between: [6, null] }], max: null }] } },
  'Equipment Age Term',
);

describe('uncoveredText', () => {
  it('reports requirement text nothing quotes, joining consecutive lines into one passage', () => {
    const policy = policyOf([rule({ operator: 'min', field: 'guarantor.fico', value: 700 }, 'Minimum FICO 700.'), lookup]);
    expect(uncoveredText(policy, pages)).toEqual([
      { page: 1, text: 'Maximum amount $250,000 for all deals.' },
      { page: 1, text: 'No more than two open tax liens and no judgments over $10,000.' },
    ]);
  });

  it('skips headings, and treats table rows as covered when a rule uses all their numbers', () => {
    const policy = policyOf([lookup]);
    const texts = uncoveredText(policy, pages).map((u) => u.text);
    expect(texts).not.toContain('Acme Capital Credit Guide');
    expect(texts.some((t) => t.includes('60 months') || t.includes('Not offered'))).toBe(false);
  });

  it('counts a line as covered when a quote shares a long run of its words, or a program note does', () => {
    const policy = policyOf([rule({ operator: 'max', field: 'loan.amount', value: 250000 }, 'Maximum amount $250,000'), lookup], {
      programs: [{ key: 'a', name: 'A', rank: 1, rateNote: 'No more than two open tax liens and no judgments over $10,000.' }],
    });
    expect(uncoveredText(policy, pages).map((u) => u.text)).toEqual(['Minimum FICO 700.']);
  });

  it('catches a requirement dropped from a real answer key (D-047)', async () => {
    const { policy, pages: real } = await loadFixture('northwind');
    expect(uncoveredText(policy, real).some((u) => u.text.includes('Sale-leasebacks'))).toBe(false);
    const dropped = { ...policy, rules: policy.rules.filter((r) => !r.source?.quote.includes('Sale-leasebacks')) };
    expect(uncoveredText(dropped, real).map((u) => u.text)).toContainEqual(expect.stringContaining('Sale-leasebacks are not offered'));
  });
});

describe('uncoveredClauses', () => {
  it('makes each passage an uncovered clause with no kind', () => {
    expect(uncoveredClauses([{ page: 2, text: 'Text' }])).toEqual([
      expect.objectContaining({ source: { page: 2, quote: 'Text' }, category: 'uncovered', kind: null, term: null }),
    ]);
  });
});
