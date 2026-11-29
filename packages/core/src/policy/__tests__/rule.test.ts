import { describe, expect, it } from 'vitest';
import { Rule, type RuleInput } from '../rule';

const messages = (rule: RuleInput) => (Rule.safeParse(rule).error?.issues ?? []).map((i) => i.message);

describe('Rule', () => {
  it('picks the right shape by operator', () => {
    const rule = { program: null, operator: 'min', field: 'guarantor.fico', value: 680, severity: 'hard' } as const;
    expect(Rule.parse(rule)).toMatchObject({ operator: 'min', value: 680, whenMissing: 'unknown' });
  });

  it('pairs require_docs with doc_requirement, rate_adjustment with pricing, manual with manual_check', () => {
    const docs = {
      program: 'a',
      operator: 'require_docs' as const,
      value: { documents: ['Bank statements'] },
      message: 'Docs',
    };
    expect(Rule.safeParse({ ...docs, severity: 'doc_requirement' }).success).toBe(true);
    expect(messages({ ...docs, severity: 'hard' })).toEqual(['"require_docs" rules must have severity "doc_requirement"']);

    const pricing = {
      program: null,
      operator: 'rate_adjustment' as const,
      value: { minPct: 1, maxPct: 1 },
      message: 'Private party +1.00%',
    };
    expect(Rule.safeParse({ ...pricing, severity: 'pricing' }).success).toBe(true);
    expect(Rule.safeParse({ ...pricing, severity: 'soft' }).success).toBe(false);

    const manual = { program: null, operator: 'manual', message: 'Underwriting call' } as const;
    expect(Rule.safeParse({ ...manual, severity: 'manual_check' }).success).toBe(true);
    expect(Rule.safeParse({ ...manual, severity: 'hard' }).success).toBe(false);
  });

  it('only lets checks be hard or soft', () => {
    const rule = { program: null, operator: 'min', field: 'guarantor.fico', value: 680, severity: 'pricing' } as const;
    expect(messages(rule)).toEqual(['"min" is a check, so its severity must be "hard" or "soft"']);
  });

  it('no longer has ratio_min or min_or_none (D-029)', () => {
    for (const operator of ['ratio_min', 'min_or_none']) {
      const rule = { program: null, operator, field: 'loan.amount', value: 1, severity: 'hard' };
      expect(Rule.safeParse(rule).success).toBe(false);
    }
  });

  describe('terms on in / not_in rules (D-043)', () => {
    const exclusion = (terms: unknown) =>
      ({ program: null, operator: 'not_in', field: 'business.industry', value: ['cannabis', 'atm', 'kiosk'], severity: 'hard', terms }) as RuleInput;

    it('accepts terms whose codes equal the value, including one term mapping to two codes', () => {
      const rule = Rule.parse(exclusion([{ term: 'Cannabis', codes: ['cannabis'], confidence: 98 }, { term: 'ATMs and kiosks', codes: ['atm', 'kiosk'] }]));
      expect(rule.terms[1]).toEqual({ term: 'ATMs and kiosks', codes: ['atm', 'kiosk'], confidence: null });
    });

    it('rejects a code in the value that no term explains, and a term code missing from the value', () => {
      expect(Rule.safeParse(exclusion([{ term: 'Cannabis', codes: ['cannabis'] }])).success).toBe(false);
      const extra = [{ term: 'Cannabis', codes: ['cannabis'] }, { term: 'ATMs and kiosks', codes: ['atm', 'kiosk'] }, { term: 'Gaming', codes: ['gambling'] }];
      expect(Rule.safeParse(exclusion(extra)).error?.issues[0]?.message).toBe('the codes in terms must equal the codes in value');
    });

    it('allows rules without terms, e.g. state lists', () => {
      expect(Rule.safeParse(exclusion([])).success).toBe(true);
    });
  });
});
