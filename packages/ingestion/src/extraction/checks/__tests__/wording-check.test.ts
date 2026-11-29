import { describe, expect, it } from 'vitest';
import { policyOf, rule } from '../../../../test/policies';
import { wordingCheck, wordingFlags } from '../wording-check';

const ruleWith = (severity: 'hard' | 'soft', quote: string) =>
  policyOf([rule({ operator: 'min', field: 'business.annual_revenue', value: 500000, severity }, quote)]).rules[0]!;

describe('wordingFlags', () => {
  it('flags a hard rule whose quote reads as a preference', () => {
    expect(wordingFlags(ruleWith('hard', 'We prefer at least $500,000 in sales.'))).toEqual([
      { code: 'wording_soft', message: 'The quote says "prefer", but the rule is hard. Make it soft if a deal can still pass without it.' },
    ]);
    expect(wordingFlags(ruleWith('hard', 'Generally $500,000 in sales.'))[0]?.code).toBe('wording_soft');
  });

  it('flags a pass/fail rule whose quote suggests an underwriter review', () => {
    expect(wordingFlags(ruleWith('hard', '$500,000 in sales; others case-by-case.'))[0]?.code).toBe('wording_manual');
    expect(wordingFlags(ruleWith('soft', 'Below $500,000 will be considered.'))[0]?.code).toBe('wording_manual');
  });

  it('leaves matching wording alone, and does not treat "not desired" as soft (D-041)', () => {
    expect(wordingFlags(ruleWith('soft', 'We prefer at least $500,000 in sales.'))).toEqual([]);
    expect(wordingFlags(ruleWith('hard', 'Minimum $500,000 in sales.'))).toEqual([]);
    expect(wordingFlags(ruleWith('hard', 'Revenue under $500,000 is not desired.'))).toEqual([]);
  });

  it('does not flag manual rules', () => {
    const [manual] = policyOf([rule({ operator: 'manual', severity: 'manual_check', message: 'Call' }, 'Restaurants: call to discuss.')]).rules;
    expect(wordingFlags(manual!)).toEqual([]);
  });
});

describe('wordingCheck', () => {
  it('returns flags per rule (D-007)', () => {
    const policy = policyOf([rule({ operator: 'min', field: 'guarantor.fico', value: 700 }, 'Typically 700'), rule({ operator: 'min', field: 'guarantor.fico', value: 700 }, 'Minimum 700')]);
    expect(wordingCheck(policy).map((f) => f.length)).toEqual([1, 0]);
  });
});
