import { describe, expect, it } from 'vitest';
import { formProblems, isRequired, REQUIRED_MESSAGE } from '../form-problems';

const field = (key: string, extra: Record<string, unknown> = {}) =>
  ({ key, label: key, question: key, inputType: 'number', validation: null, tier: 'core', askWhen: null, ...extra }) as never;
const today = new Date('2026-11-29T00:00:00Z');

describe('formProblems', () => {
  it('requires unanswered core questions, but not ones optional by design or hidden by their condition', () => {
    const fields = [
      field('credit.recent_contract_count'),
      field('credit.paynet'),
      field('guarantor.bankruptcy_discharge_date', { inputType: 'date', askWhen: { '==': [{ var: 'guarantor.has_bankruptcy' }, true] } }),
      field('guarantor.owns_home', { tier: 'extended', inputType: 'boolean' }),
    ];
    expect(formProblems(fields, { 'guarantor.has_bankruptcy': false }, { requireCore: true, today })).toEqual({ 'credit.recent_contract_count': REQUIRED_MESSAGE });
  });

  it('checks the answers given even when nothing is required', () => {
    const fields = [field('guarantor.fico', { validation: { min: 300, max: 850 } }), field('business.start_date', { inputType: 'date' })];
    expect(formProblems(fields, { 'guarantor.fico': 900, 'business.start_date': '2030-01-01' }, { today })).toEqual({
      'guarantor.fico': 'Enter a number from 300 to 850.',
      'business.start_date': 'This date can’t be in the future.',
    });
  });

  it('reads saved answers for show-conditions', () => {
    const date = field('guarantor.bankruptcy_discharge_date', { inputType: 'date', askWhen: { '==': [{ var: 'guarantor.has_bankruptcy' }, true] } });
    expect(formProblems([date], { 'guarantor.bankruptcy_discharge_date': '2099-01-01' }, { saved: { 'guarantor.has_bankruptcy': true }, today })).toEqual({
      'guarantor.bankruptcy_discharge_date': 'This date can’t be in the future.',
    });
  });
});

describe('isRequired', () => {
  it('is true for core questions except PayNet and the discharge date', () => {
    expect(isRequired({ key: 'loan.amount', tier: 'core' })).toBe(true);
    expect(isRequired({ key: 'credit.paynet', tier: 'core' })).toBe(false);
    expect(isRequired({ key: 'guarantor.owns_home', tier: 'extended' })).toBe(false);
  });
});
