import { describe, expect, it } from 'vitest';
import { alignPrograms, canonical, normalizeRule, scoreRules } from '../score-extraction';

const rule = (over: object = {}) => ({ program: 'gold', field: 'guarantor.fico', operator: 'min', value: 720, appliesWhen: null, severity: 'hard', ...over });

describe('canonical', () => {
  it('ignores object key order and the order of code lists', () => {
    expect(canonical({ b: ['y', 'x'], a: 1 })).toBe(canonical({ a: 1, b: ['x', 'y'] }));
    expect(canonical(undefined)).toBe('null');
  });
});

describe('scoreRules', () => {
  it('counts exact matches, close ones (same program, field and operator), missing and extra rules', () => {
    const expected = [rule(), rule({ program: 'silver', value: 690 }), rule({ field: 'loan.amount', operator: 'max', value: 350000 })];
    const got = [rule(), rule({ program: 'silver', value: 700 }), rule({ field: 'credit.paynet', value: 680 })];
    const s = scoreRules(expected, got);
    expect([s.exact, s.close, s.missing.length, s.extra.length]).toEqual([1, 1, 1, 1]);
    expect(s.differing[0]).toContain('got 700');
  });

  it('matches each extracted rule at most once', () => {
    expect(scoreRules([rule(), rule()], [rule()])).toMatchObject({ exact: 1, missing: [expect.any(String)] });
  });
});

describe('alignPrograms', () => {
  const p = (key: string, name: string, rank: number) => ({ key, name, rank });

  it('matches programs by key, then by name, then by rank', () => {
    const map = alignPrograms([p('established', 'Established Practice Program', 1), p('new', 'New Practice', 2)], [p('established_practice', 'Established Practice', 1), p('x', 'Starter', 2)]);
    expect(Object.fromEntries(map)).toEqual({ established_practice: 'established', x: 'new' });
  });

  it('treats a single extracted program as lender-wide when the key has no programs', () => {
    expect(Object.fromEntries(alignPrograms([], [p('transportation_credit', 'Transportation Credit', 1)]))).toEqual({ transportation_credit: null });
  });
});

describe('normalizeRule', () => {
  it('treats a one-code `in` condition like `==`', () => {
    const a = normalizeRule(rule({ appliesWhen: { in: [{ var: 'equipment.type' }, ['reefer_trailer']] } }));
    const b = normalizeRule(rule({ appliesWhen: { '==': [{ var: 'equipment.type' }, 'reefer_trailer'] } }));
    expect(canonical(a.appliesWhen)).toBe(canonical(b.appliesWhen));
  });

  it('sorts lookup dimensions and moves row matchers with them', () => {
    const lookup = (dims: string[], when: object[]) => rule({ operator: 'lookup', value: { dims, rows: [{ when, max: 60 }] } });
    const a = normalizeRule(lookup(['equipment.type', 'equipment.age_years'], [{ eq: 'class_8_truck' }, { between: [0, 2] }]));
    const b = normalizeRule(lookup(['equipment.age_years', 'equipment.type'], [{ between: [0, 2] }, { eq: 'class_8_truck' }]));
    expect(canonical(a.value)).toBe(canonical(b.value));
  });
});
