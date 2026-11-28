import { Policy, type PolicyInput } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import { checkOptions, invalidOptions } from '../option-check';

const STATES = new Set(['CA', 'NY', 'TX']);
const INDUSTRIES = new Set(['cannabis', 'gambling']);
const optionsOf = (field: string) => (field === 'business.state' ? STATES : field === 'business.industry' ? INDUSTRIES : null);

const policy = (rules: PolicyInput['rules']) => Policy.parse({ lender: { slug: 'x', name: 'X' }, programs: [], rules });

describe('invalidOptions', () => {
  it('finds values that are not options of the field, including codes in terms', () => {
    const [states, industries] = policy([
      { program: null, operator: 'not_in', field: 'business.state', value: ['CA', 'NY', 'PR'], severity: 'hard' },
      { program: null, operator: 'not_in', field: 'business.industry', value: ['cannabis', 'crypto'], severity: 'hard', terms: [{ term: 'Cannabis', codes: ['cannabis'] }, { term: 'Crypto', codes: ['crypto'] }] },
    ]).rules;
    expect(invalidOptions(states!, optionsOf)).toEqual(['PR']);
    expect(invalidOptions(industries!, optionsOf)).toEqual(['crypto']);
  });

  it('ignores fields without fixed options and operators other than in / not_in', () => {
    const [amount] = policy([{ program: null, operator: 'max', field: 'loan.amount', value: 10, severity: 'hard' }]).rules;
    expect(invalidOptions(amount!, optionsOf)).toEqual([]);
  });
});

describe('checkOptions', () => {
  it('flags only the rules with invalid values (D-044)', () => {
    const checked = checkOptions(
      policy([
        { program: null, operator: 'not_in', field: 'business.state', value: ['CA', 'PR'], severity: 'hard' },
        { program: null, operator: 'in', field: 'business.state', value: ['TX'], severity: 'hard' },
      ]),
      optionsOf,
    );
    expect(checked.rules.map((r) => r.flags)).toEqual([[{ code: 'invalid_option', message: '"PR" is not a valid option for business.state' }], []]);
  });
});
