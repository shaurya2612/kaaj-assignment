import { describe, expect, it } from 'vitest';
import { field } from '../../../../test/catalog';
import { givenAnswers, questionsByImpact, questionsForRequest } from '../more-questions';

const ext = (key: string, impactScore: number, lendersChecked: number, hardRules = 0) => ({
  ...field(key, key, 'number', { tier: 'extended', scope: 'profile' }),
  impactScore,
  lendersChecked,
  hardRules,
});

describe('questionsByImpact', () => {
  it('offers unanswered extended questions lenders check, most decisive first', () => {
    const ranked = [ext('guarantor.years_licensed', 1, 1), ext('guarantor.owns_home', 2, 2), ext('business.trucks_operated', 0, 0), ext('guarantor.years_at_residence', 0.5, 1)];
    const offered = questionsByImpact(ranked, { 'guarantor.years_at_residence': 5 });
    expect(offered.map((q) => q.field.key)).toEqual(['guarantor.owns_home', 'guarantor.years_licensed']);
    expect(offered.map((q) => q.note)).toEqual(['Checked by 2 lenders', 'Checked by 1 lender']);
  });

  it('leaves out core questions, which the forms already ask', () => {
    expect(questionsByImpact([{ ...ext('guarantor.fico', 5, 5), tier: 'core' }], {})).toEqual([]);
  });
});

describe('questionsForRequest', () => {
  it('uses the per-request ranking and its reasons once a check has run', () => {
    const next = [
      { field: 'credit.paynet', score: 2, lendersAffected: 2, lenderIds: [], reason: "Could change 2 lenders' answers", definition: field('credit.paynet', 'PayNet score', 'number') },
      { field: 'equipment.mileage', score: 1, lendersAffected: 1, lenderIds: [], reason: "Could change 1 lender's answer", definition: null },
    ];
    const offered = questionsForRequest(next, [ext('guarantor.owns_home', 2, 2)], {});
    expect(offered).toEqual([{ field: next[0]!.definition, note: "Could change 2 lenders' answers" }]);
  });

  it('falls back to the impact ranking when the check left nothing to ask', () => {
    expect(questionsForRequest([], [ext('guarantor.owns_home', 2, 2)], {}).map((q) => q.field.key)).toEqual(['guarantor.owns_home']);
  });
});

describe('givenAnswers', () => {
  it('drops skipped questions but keeps a No and a zero', () => {
    expect(givenAnswers({ a: null, b: '', c: undefined, d: false, e: 0, f: 'TX' })).toEqual({ d: false, e: 0, f: 'TX' });
  });
});
