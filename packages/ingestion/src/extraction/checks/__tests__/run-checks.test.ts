import { Policy, US_STATES } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import { FIXTURES, loadFixture, policyOf, rule, seedValidationOf, seedVocabulary } from '../../../../test/policies';
import { describeRule, runChecks, type CheckContext } from '../run-checks';

const ctx = (pages: CheckContext['pages']): CheckContext => ({
  pages,
  vocabulary: seedVocabulary,
  optionsOf: (field) => (field === 'business.state' ? new Set<string>(US_STATES) : null),
  validationOf: seedValidationOf,
});

describe('runChecks', () => {
  it('adds every check’s flags to the right rule, keeping existing flags', () => {
    const policy = policyOf([
      { ...rule({ operator: 'min', field: 'guarantor.fico', value: 665 }, 'Minimum FICO 685'), flags: [{ code: 'model_note', message: 'n' }] },
      rule({ operator: 'not_in', field: 'business.state', value: ['CA', 'PR'] }, 'Not in CA or PR'),
      rule({ operator: 'min', field: 'guarantor.fico', value: 700 }, 'We prefer FICO 700'),
    ]);
    const pages = [{ page: 1, text: 'Minimum FICO 685\nNot in CA or PR\nWe prefer FICO 700' }];
    const checked = runChecks(policy, ctx(pages));
    expect(checked.rules.map((r) => r.flags.map((f) => f.code))).toEqual([['model_note', 'number_not_in_quote'], ['invalid_option'], ['wording_soft']]);
    expect(checked.unmapped).toEqual([]);
    expect(Policy.safeParse(checked).success).toBe(true);
  });

  it('flags both rules of a contradiction, each naming the other in words', () => {
    const policy = policyOf(
      [rule({ program: 'gold', operator: 'min', field: 'loan.amount', value: 50000 }, 'Min $50,000'), rule({ operator: 'max', field: 'loan.amount', value: 25000 }, 'Up to $25,000')],
      { programs: [{ key: 'gold', name: 'Gold', rank: 1 }] },
    );
    const checked = runChecks(policy, ctx([{ page: 1, text: 'Min $50,000\nUp to $25,000' }]));
    expect(checked.rules[0]!.flags).toContainEqual({ code: 'contradicts', message: 'No deal can meet both this and “Required: Loan amount at most $25,000”.' });
    expect(checked.rules[1]!.flags.map((f) => f.code)).toContain('contradicts');
    expect(describeRule(policy, 0, seedVocabulary)).toBe('Gold — Required: Loan amount at least $50,000');
  });

  it('adds passages nothing quotes as uncovered clauses', () => {
    const policy = policyOf([rule({ operator: 'min', field: 'guarantor.fico', value: 685 }, 'Minimum FICO 685')]);
    const checked = runChecks(policy, ctx([{ page: 1, text: 'Minimum FICO 685\nNo bankruptcies in the last 7 years.' }]));
    expect(checked.unmapped.map((u) => [u.category, u.source.quote])).toEqual([['uncovered', 'No bankruptcies in the last 7 years.']]);
  });

  it.each(FIXTURES)('raises no code-check flags on the %s answer key', async (name) => {
    const { policy, pages } = await loadFixture(name);
    const checked = runChecks(policy, ctx(pages));
    const added = checked.rules.flatMap((r, i) => r.flags.slice(policy.rules[i]!.flags.length).map((f) => `${r.source?.quote}: ${f.code}`));
    expect(added).toEqual([]);
  });
});
