import { describe, expect, it } from 'vitest';
import { policyOf, rule } from '../../../../test/policies';
import { logicNumbers, missingNumbers, numberCheck, quoteReadings, ruleNumbers } from '../number-check';

const one = (r: Parameters<typeof rule>[0], quote: string) => policyOf([rule(r, quote)]).rules[0]!;

describe('quoteReadings', () => {
  it('reads plain numbers, thousands separators, k / MM / million and percentages', () => {
    const r = quoteReadings('$350,000; 75k; $1MM; 1.5 million; 60%');
    for (const n of [350000, 75000, 1e6, 1.5e6, 60, 0.6]) expect(r).toContain(n);
  });

  it('adds the forms rules use: over N as N + 1, under N as N − 1, years as months', () => {
    expect(quoteReadings('Over 12 years')).toEqual(expect.arrayContaining([12, 13, 11, 144]));
  });

  it('reads number words', () => {
    expect(quoteReadings('two years of tax returns')).toContain(2);
  });

  it('does not read "m" inside a word as millions', () => {
    expect(quoteReadings('12 months')).toContain(12);
    expect(quoteReadings('12 months')).not.toContain(12e6);
  });
});

describe('logicNumbers', () => {
  it('collects numbers from nested values and ignores booleans and nulls', () => {
    expect(logicNumbers({ and: [{ '>': [{ var: 'loan.amount' }, 150000] }, { '==': [{ var: 'x' }, true] }, null] })).toEqual([150000]);
  });
});

describe('ruleNumbers', () => {
  it('takes thresholds, rate adjustments and condition numbers, but not zero', () => {
    expect(ruleNumbers(one({ operator: 'between', field: 'loan.term_months', value: [24, 72] }, 'q'))).toEqual([24, 72]);
    expect(ruleNumbers(one({ operator: 'rate_adjustment', value: { minPct: 0.25, maxPct: 0.5 }, severity: 'pricing', message: 'Titled' }, 'q'))).toEqual([0.25, 0.5]);
    expect(ruleNumbers(one({ operator: 'max', field: 'guarantor.open_tax_liens', value: 0, appliesWhen: { '>': [{ var: 'loan.amount' }, 5000] } }, 'q'))).toEqual([5000]);
  });
});

describe('missingNumbers', () => {
  it('accepts numbers in any form the quote supports', () => {
    expect(missingNumbers(one({ operator: 'min', field: 'credit.comparable_credit_ratio', value: 0.6 }, 'at least 60% of the amount'))).toEqual([]);
    expect(missingNumbers(one({ operator: 'max', field: 'loan.amount', value: 350000 }, 'Maximum amount $350,000 $200,000'))).toEqual([]);
    expect(missingNumbers(one({ operator: 'min', field: 'equipment.age_years', value: 13 }, 'Over 12: not offered'))).toEqual([]);
  });

  it('finds a misread or invented number (D-007)', () => {
    expect(missingNumbers(one({ operator: 'min', field: 'guarantor.fico', value: 665 }, 'Minimum FICO 685'))).toEqual([665]);
  });

  it('checks numbers in the condition too', () => {
    const r = one({ operator: 'require_docs', value: { documents: ['Tax returns'] }, severity: 'doc_requirement', message: 'Docs', appliesWhen: { '>': [{ var: 'loan.amount' }, 250000] } }, 'Over $150,000: tax returns');
    expect(missingNumbers(r)).toEqual([250000]);
  });

  it('skips lookup tables, whose quote is the table heading', () => {
    const r = one({ operator: 'lookup', field: 'loan.term_months', value: { dims: ['equipment.age_years'], rows: [{ when: [{ between: [0, 3] }], max: 72 }] } }, 'Maximum Term by Equipment Age');
    expect(missingNumbers(r)).toEqual([]);
  });
});

describe('numberCheck', () => {
  it('flags each rule with numbers its quote does not have', () => {
    const policy = policyOf([
      rule({ operator: 'min', field: 'guarantor.fico', value: 720 }, 'Minimum FICO 720'),
      rule({ operator: 'between', field: 'loan.term_months', value: [12, 84] }, 'Terms from 24 to 72 months'),
    ]);
    expect(numberCheck(policy)).toEqual([[], [{ code: 'number_not_in_quote', message: "12, 84 aren't in the quote." }]]);
  });
});
