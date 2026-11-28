import { describe, expect, it } from 'vitest';
import { policyOf, rule, seedVocabulary } from '../../../../test/policies';
import { fieldCheck, fieldFlags } from '../field-check';

const codes = (r: Parameters<typeof rule>[0]) => fieldFlags(policyOf([rule(r)]).rules[0]!, seedVocabulary).map((f) => f.code);

describe('fieldFlags', () => {
  it('accepts known fields with fitting operators', () => {
    expect(codes({ operator: 'min', field: 'guarantor.fico', value: 700 })).toEqual([]);
    expect(codes({ operator: 'is_false', field: 'guarantor.has_repossessions' })).toEqual([]);
    expect(codes({ operator: 'not_in', field: 'business.state', value: ['CA'] })).toEqual([]);
  });

  it('flags an invented field, in the rule or its condition', () => {
    expect(codes({ operator: 'is_true', field: 'deal.has_down_payment' })).toEqual(['unknown_field']);
    expect(codes({ operator: 'min', field: 'guarantor.fico', value: 700, appliesWhen: { '==': [{ var: 'deal.is_corp' }, true] } })).toEqual(['unknown_field']);
  });

  it('flags an operator that does not suit the field type', () => {
    expect(fieldFlags(policyOf([rule({ operator: 'not_in', field: 'guarantor.has_tax_liens', value: [1] })]).rules[0]!, seedVocabulary)).toEqual([
      { code: 'operator_mismatch', message: '"not_in" needs a select field, but guarantor.has_tax_liens is boolean.' },
    ]);
    expect(codes({ operator: 'min', field: 'business.state', value: 1 })).toEqual(['operator_mismatch']);
  });

  it("checks a manual rule's field exists, but not its operator", () => {
    expect(codes({ operator: 'manual', field: 'business.industry', severity: 'manual_check', message: 'Call' })).toEqual([]);
    expect(codes({ operator: 'manual', field: 'business.vibe', severity: 'manual_check', message: 'Call' })).toEqual(['unknown_field']);
  });
});

describe('fieldCheck', () => {
  it('returns flags per rule (D-007)', () => {
    const policy = policyOf([rule({ operator: 'min', field: 'guarantor.fico', value: 700 }), rule({ operator: 'min', field: 'loan.nope', value: 1 })]);
    expect(fieldCheck(policy, seedVocabulary).map((f) => f.length)).toEqual([0, 1]);
  });
});
