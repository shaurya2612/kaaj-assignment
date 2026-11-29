import { describe, expect, it } from 'vitest';
import type { FieldDefinition } from '../../fields/field-definition';
import { Policy } from '../../policy/policy';
import { lenderFollowUps } from '../follow-ups';

const f = (key: string): FieldDefinition => ({
  key,
  label: key,
  question: `${key}?`,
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

describe('lenderFollowUps', () => {
  const policy = Policy.parse({
    lender: { slug: 'test', name: 'Test' },
    programs: [
      { key: 'a', name: 'Tier A', rank: 1, appliesWhen: { '==': [{ var: 'deal.has_guarantor' }, true] } },
      { key: 'b', name: 'Tier B', rank: 2 },
    ],
    rules: [
      { program: 'a', operator: 'min', field: 'guarantor.fico', value: 740, severity: 'hard' },
      { program: 'b', operator: 'min', field: 'credit.paynet', value: 650, severity: 'hard' },
      { program: 'b', operator: 'min', field: 'business.annual_revenue', value: 250000, severity: 'soft' },
    ],
  });

  const catalog = ['deal.has_guarantor', 'guarantor.fico', 'credit.paynet', 'business.annual_revenue'].map(f);
  const taxonomy = { industries: [], equipmentTypes: [] };

  it('asks condition fields for best pending programs first, then hard rules, then soft rules', () => {
    const questions = lenderFollowUps({ policy, features: {}, catalog, taxonomy });
    expect(questions).toEqual([
      { field: 'deal.has_guarantor', unlocksProgram: 'Tier A', unlocksRank: 1, hard: true, fromCondition: true },
      { field: 'credit.paynet', unlocksProgram: 'Tier B', unlocksRank: 2, hard: true, fromCondition: false },
      { field: 'business.annual_revenue', unlocksProgram: 'Tier B', unlocksRank: 2, hard: false, fromCondition: false },
    ]);
  });

  it('drops fields belonging only to programs that already hard-failed', () => {
    const questions = lenderFollowUps({
      policy,
      features: { 'deal.has_guarantor': true, 'guarantor.fico': 690 },
      catalog,
      taxonomy,
    });
    expect(questions.map((q) => q.field)).toEqual(['credit.paynet', 'business.annual_revenue']);
  });

  it('skips pending programs ranked no better than an already-confirmed program', () => {
    const questions = lenderFollowUps({
      policy,
      features: { 'deal.has_guarantor': true, 'guarantor.fico': 750, 'business.annual_revenue': 300000 },
      catalog,
      taxonomy,
    });
    // Tier A (rank 1) is confirmed; Tier B (rank 2) still has credit.paynet unknown, so don't ask it.
    expect(questions).toEqual([]);
  });
});
