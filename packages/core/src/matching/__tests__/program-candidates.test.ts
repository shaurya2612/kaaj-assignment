import { describe, expect, it } from 'vitest';
import type { FieldDefinition } from '../../fields/field-definition';
import { Policy } from '../../policy/policy';
import { buildVocabulary } from '../explain';
import { evaluateCandidates } from '../program-candidates';

const field = (key: string, label: string): FieldDefinition => ({
  key,
  label,
  question: `${label}?`,
  helpText: null,
  inputType: 'number',
  unit: null,
  optionsSource: null,
  options: null,
  validation: null,
  tier: 'core',
  scope: 'profile',
  enrichableFrom: [],
  derivedFrom: null,
  askWhen: null,
  createdFromDocumentId: null,
});

const catalogList = [
  field('guarantor.fico', 'FICO'),
  field('deal.has_guarantor', 'Personal guarantee'),
  field('business.annual_revenue', 'Annual sales'),
];

describe('evaluateCandidates', () => {
  const policy = Policy.parse({
    lender: { slug: 'test', name: 'Test' },
    programs: [
      { key: 'pg', name: 'Personal Guarantee', rank: 1, appliesWhen: { '==': [{ var: 'deal.has_guarantor' }, true] } },
      { key: 'corp', name: 'Corp Only', rank: 2, appliesWhen: { '==': [{ var: 'deal.has_guarantor' }, false] } },
    ],
    rules: [
      { program: 'pg', operator: 'min', field: 'guarantor.fico', value: 700, severity: 'hard' },
      { program: 'corp', operator: 'min', field: 'business.annual_revenue', value: 1000000, severity: 'hard' },
    ],
  });

  const ctx = (features: Record<string, unknown>) => ({
    features,
    taxonomy: { industries: [], equipmentTypes: [] },
    catalog: new Map(catalogList.map((f) => [f.key, f])),
  });
  const vocab = buildVocabulary(catalogList, { industries: [], equipmentTypes: [] });

  it('skips programs whose appliesWhen is false and marks confirmed/pending/out accurately', () => {
    const res = evaluateCandidates(policy, ctx({ 'deal.has_guarantor': true, 'guarantor.fico': 720 }), vocab);
    expect(res.candidates).toHaveLength(1);
    expect(res.candidates[0]!.program.key).toBe('pg');
    expect(res.candidates[0]!.state).toBe('confirmed');
  });

  it('marks programs with missing condition fields as pending with conditionMissing', () => {
    const res = evaluateCandidates(policy, ctx({}), vocab);
    expect(res.candidates.map((c) => [c.program.key, c.state, c.conditionMissing])).toEqual([
      ['pg', 'pending', ['deal.has_guarantor']],
      ['corp', 'pending', ['deal.has_guarantor']],
    ]);
  });
});
