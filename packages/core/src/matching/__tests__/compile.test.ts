import { describe, expect, it } from 'vitest';
import { Policy } from '../../policy/policy';
import { buildTaxonomyIndex, compilePolicy } from '../compile';
import { matchTaxonomyCode } from '../taxonomy-match';
import { evaluateJsonLogic, toNested } from '../../jsonlogic/evaluate';

const taxonomy = {
  industries: [
    { code: 'transportation', label: 'Transportation', parent: null, synonyms: [], description: null },
    { code: 'trucking', label: 'Trucking', parent: 'transportation', synonyms: [], description: null },
    { code: 'otr_trucking', label: 'OTR Trucking', parent: 'trucking', synonyms: [], description: null },
  ],
  equipmentTypes: [],
};

describe('compilePolicy and buildTaxonomyIndex', () => {
  it('precomputes taxonomy ancestor and descendant lookup maps matching unindexed results', () => {
    const idx = buildTaxonomyIndex(taxonomy);
    expect(matchTaxonomyCode('otr_trucking', ['trucking'], taxonomy.industries, idx.industries)).toBe('match');
    expect(matchTaxonomyCode('trucking', ['otr_trucking'], taxonomy.industries, idx.industries)).toBe('ambiguous');
    expect(matchTaxonomyCode('transportation', ['transportation'], taxonomy.industries, idx.industries)).toBe('match');
    expect(matchTaxonomyCode('unknown_code', ['trucking'], taxonomy.industries, idx.industries)).toBe('no_match');
  });

  it('precompiles program conditions, rule conditions, and expression rules for reuse', () => {
    const expr = {
      or: [
        { '>=': [{ var: 'credit.largest_comparable_credit' }, { var: 'loan.amount' }] },
        { '>=': [{ var: 'credit.recent_contract_count' }, 3] },
      ],
    };
    const policy = Policy.parse({
      lender: { slug: 'stearns', name: 'Stearns' },
      programs: [{ key: 't1', name: 'Tier 1', rank: 1, appliesWhen: { '==': [{ var: 'deal.has_guarantor' }, true] } }],
      rules: [{ program: 't1', operator: 'expression', value: expr, severity: 'hard', message: 'Comp debt' }],
    });

    const compiled = compilePolicy(policy);
    expect(compiled.expressions.size).toBe(3);

    const features = { 'credit.largest_comparable_credit': 120000, 'loan.amount': 100000 };
    const res = evaluateJsonLogic(policy.rules[0]!.value as typeof expr, features, {
      nested: toNested(features),
      compiled: compiled.expressions,
    });
    expect(res).toEqual({ status: 'ok', value: true });
  });
});
