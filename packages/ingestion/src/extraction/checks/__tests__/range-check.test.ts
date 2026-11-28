import { describe, expect, it } from 'vitest';
import { policyOf, rule, seedValidationOf } from '../../../../test/policies';
import { conflictFlags, rangeCheck, valueFlags } from '../range-check';

const programs = [{ key: 'gold', name: 'Gold', rank: 1 }, { key: 'silver', name: 'Silver', rank: 2 }];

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

describe('conflictFlags', () => {
  it('flags a minimum above a maximum for the same deals, including a lender-wide one', () => {
    const { rules } = policyOf(
      [
        rule({ program: 'gold', operator: 'min', field: 'loan.amount', value: 50000 }),
        rule({ operator: 'max', field: 'loan.amount', value: 25000 }),
      ],
      { programs },
    );
    expect(conflictFlags(rules[0]!, rules)[0]?.code).toBe('min_above_max');
  });

  it('allows it across programs, under different conditions, or for soft rules', () => {
    const when = { '==': [{ var: 'credit.paynet' }, null] };
    const { rules } = policyOf(
      [
        rule({ program: 'gold', operator: 'min', field: 'loan.amount', value: 50000 }),
        rule({ program: 'silver', operator: 'max', field: 'loan.amount', value: 25000 }),
        rule({ program: 'gold', operator: 'max', field: 'loan.amount', value: 25000, appliesWhen: when }),
        rule({ program: 'gold', operator: 'max', field: 'loan.amount', value: 25000, severity: 'soft' }),
      ],
      { programs },
    );
    expect(conflictFlags(rules[0]!, rules)).toEqual([]);
  });
});

describe('rangeCheck', () => {
  it('returns both kinds of flag per rule (D-007)', () => {
    const policy = policyOf([rule({ operator: 'min', field: 'guarantor.fico', value: 900 }), rule({ operator: 'max', field: 'guarantor.fico', value: 850 })]);
    expect(rangeCheck(policy, seedValidationOf).map((f) => f.map((x) => x.code))).toEqual([['out_of_range', 'min_above_max'], []]);
  });
});
