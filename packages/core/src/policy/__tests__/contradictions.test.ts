import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { clash, contradictionFlags, findContradictions } from '../contradictions';
import { Policy } from '../policy';
import { Rule, type RuleInput } from '../rule';

const r = (x: Record<string, unknown>) => Rule.parse({ program: null, severity: 'hard', source: { page: 1, quote: 'q' }, ...x } as RuleInput);
const fico = (operator: 'min' | 'max', value: number, x: Record<string, unknown> = {}) => r({ operator, field: 'guarantor.fico', value, ...x });

describe('clash', () => {
  it('finds ranges on one field that never overlap', () => {
    expect(clash(fico('min', 720), fico('max', 700))).toBe(true);
    expect(clash(fico('min', 700), fico('max', 720))).toBe(false);
    expect(clash(r({ operator: 'between', field: 'guarantor.fico', value: [600, 650] }), fico('min', 700))).toBe(true);
  });

  it('finds lists with nothing allowed, and yes beside no', () => {
    const inList = (value: string[]) => r({ operator: 'in', field: 'business.state', value });
    expect(clash(inList(['TX']), inList(['OH']))).toBe(true);
    expect(clash(inList(['TX', 'OH']), inList(['OH']))).toBe(false);
    expect(clash(inList(['TX']), r({ operator: 'not_in', field: 'business.state', value: ['TX', 'CA'] }))).toBe(true);
    expect(clash(inList(['TX', 'NV']), r({ operator: 'not_in', field: 'business.state', value: ['TX'] }))).toBe(false);
    const yesNo = (operator: 'is_true' | 'is_false') => r({ operator, field: 'guarantor.owns_home', value: null });
    expect(clash(yesNo('is_true'), yesNo('is_false'))).toBe(true);
  });

  it('counts a lender-wide rule with a program’s, but not two programs or two different conditions', () => {
    expect(clash(fico('min', 720), fico('max', 700, { program: 'tier_2' }))).toBe(true);
    expect(clash(fico('min', 720, { program: 'tier_1' }), fico('max', 700, { program: 'tier_2' }))).toBe(false);
    const startup = { '==': [{ var: 'business.is_startup' }, true] };
    expect(clash(fico('min', 720), fico('max', 700, { appliesWhen: startup }))).toBe(true);
    expect(clash(fico('min', 720, { appliesWhen: startup }), fico('max', 700, { appliesWhen: { '==': [{ var: 'credit.paynet' }, null] } }))).toBe(false);
  });

  it('ignores preferred rules, which never rule a deal out', () => {
    expect(clash(fico('min', 720), fico('max', 700, { severity: 'soft' }))).toBe(false);
  });
});

describe('findContradictions', () => {
  it('leaves out rejected rules', () => {
    expect(findContradictions({ rules: [fico('min', 720), fico('max', 700)] })).toEqual([[0, 1]]);
    expect(findContradictions({ rules: [fico('min', 720), fico('max', 700, { reviewStatus: 'rejected' })] })).toEqual([]);
  });

  it('finds none in the 5 reviewed seed policies', () => {
    const dir = fileURLToPath(new URL('../../../../db/seed-data/lenders', import.meta.url));
    for (const file of readdirSync(dir)) {
      const policy = Policy.parse(JSON.parse(readFileSync(`${dir}/${file}`, 'utf8')).policy);
      expect(findContradictions(policy), file).toEqual([]);
    }
  });
});

describe('contradictionFlags', () => {
  it('flags both rules, each naming the other', () => {
    const flags = contradictionFlags({ rules: [fico('min', 720), fico('max', 700), fico('min', 600)] }, (i) => `rule ${i}`);
    expect(flags[0]).toEqual([{ code: 'contradicts', message: 'No deal can meet both this and “rule 1”.' }]);
    expect(flags[1]).toEqual([{ code: 'contradicts', message: 'No deal can meet both this and “rule 0”.' }]);
    expect(flags[2]).toEqual([]);
  });
});
