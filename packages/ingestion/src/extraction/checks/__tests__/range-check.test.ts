import { describe, expect, it } from 'vitest';
import { policyOf, rule, seedValidationOf } from '../../../../test/policies';
import { rangeCheck, valueFlags } from '../range-check';

describe('valueFlags', () => {
  it("flags a value outside its field's range, using the field definitions (FICO 300–850)", () => {
    const [low, ok] = policyOf([rule({ operator: 'min', field: 'guarantor.fico', value: 72 }), rule({ operator: 'min', field: 'guarantor.fico', value: 720 })]).rules;
    expect(valueFlags(low!, seedValidationOf)).toEqual([{ code: 'out_of_range', message: '72 is outside the valid range for guarantor.fico (300 to 850).' }]);
    expect(valueFlags(ok!, seedValidationOf)).toEqual([]);
  });

  it('flags a fraction on a whole-number field and checks both bounds of a range', () => {
    const [frac, range] = policyOf([
      rule({ operator: 'min', field: 'guarantor.fico', value: 700.5 }),
      rule({ operator: 'between', field: 'guarantor.fico', value: [250, 900] }),
    ]).rules;
    expect(valueFlags(frac!, seedValidationOf).map((f) => f.code)).toEqual(['not_whole_number']);
    expect(valueFlags(range!, seedValidationOf).map((f) => f.code)).toEqual(['out_of_range', 'out_of_range']);
  });

  it('ignores fields without limits and rules without a field', () => {
    const [docs] = policyOf([rule({ operator: 'require_docs', value: { documents: ['Invoice'] }, severity: 'doc_requirement', message: 'Docs' })]).rules;
    expect(valueFlags(docs!, seedValidationOf)).toEqual([]);
    expect(valueFlags(policyOf([rule({ operator: 'min', field: 'guarantor.fico', value: 1 })]).rules[0]!, () => null)).toEqual([]);
  });
});

describe('rangeCheck', () => {
  it('returns both kinds of flag per rule (D-007)', () => {
    const policy = policyOf([rule({ operator: 'min', field: 'guarantor.fico', value: 900 }), rule({ operator: 'max', field: 'guarantor.fico', value: 850 })]);
    expect(rangeCheck(policy, seedValidationOf).map((f) => f.map((x) => x.code))).toEqual([['out_of_range'], []]);
  });
});
