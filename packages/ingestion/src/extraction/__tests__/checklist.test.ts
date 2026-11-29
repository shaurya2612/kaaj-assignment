import { Policy } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import { buildChecklist, fieldsUsed } from '../checklist';

const catalog = {
  coreFields: ['business.start_date', 'guarantor.fico', 'credit.paynet', 'loan.amount', 'guarantor.has_judgments'],
  derivedFrom: { 'business.years_in_business': ['business.start_date'], 'business.is_startup': ['business.start_date'] },
};
const policy = Policy.parse({
  lender: { slug: 'x', name: 'X' },
  programs: [{ key: 'launch', name: 'Launch', rank: 1, appliesWhen: { '==': [{ var: 'business.is_startup' }, true] } }],
  rules: [
    { program: null, operator: 'min', field: 'guarantor.fico', value: 700, severity: 'hard', appliesWhen: { '!=': [{ var: 'credit.paynet' }, null] } },
  ],
});

describe('fieldsUsed', () => {
  it('includes rule fields, condition variables, program conditions, and the sources of derived fields', () => {
    expect([...fieldsUsed(policy, catalog.derivedFrom)].sort()).toEqual(['business.is_startup', 'business.start_date', 'credit.paynet', 'guarantor.fico']);
  });
});

describe('buildChecklist', () => {
  it('marks covered, ambiguous (with the model note) and not mentioned, in core-field order (D-045)', () => {
    expect(buildChecklist(policy, catalog, [{ field: 'guarantor.has_judgments', note: 'Only judgments over $25,000' }])).toEqual([
      { field: 'business.start_date', status: 'covered', note: null },
      { field: 'guarantor.fico', status: 'covered', note: null },
      { field: 'credit.paynet', status: 'covered', note: null },
      { field: 'loan.amount', status: 'not_mentioned', note: null },
      { field: 'guarantor.has_judgments', status: 'ambiguous', note: 'Only judgments over $25,000' },
    ]);
  });

  it("lets the model's ambiguous call win over a rule that uses the field", () => {
    expect(buildChecklist(policy, catalog, [{ field: 'guarantor.fico', note: 'TransUnion, not FICO' }])[1]).toMatchObject({ status: 'ambiguous' });
  });
});
