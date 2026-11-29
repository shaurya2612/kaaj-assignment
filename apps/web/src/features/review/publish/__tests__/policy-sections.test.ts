import { describe, expect, it } from 'vitest';
import { rule, VERSION } from '../../../../../test/version';
import { byGroup, groupOf, groupsOf, publishable, sectionsOf } from '../policy-sections';

describe('sectionsOf', () => {
  it('puts "For every deal" first, then the programs by rank', () => {
    expect(sectionsOf(VERSION.programs).map((s) => s.title)).toEqual(['For every deal', 'Established Practice', 'New Practice']);
  });
});

describe('groupOf', () => {
  it('sorts strictness into required, preferred and what the lender also asks for', () => {
    expect(['hard', 'soft', 'doc_requirement', 'pricing', 'manual_check'].map((severity) => groupOf({ severity } as never))).toEqual([
      'required',
      'preferred',
      'also',
      'also',
      'also',
    ]);
  });
});

describe('byGroup', () => {
  it('orders by group and keeps the order inside a group', () => {
    const items = [{ severity: 'soft', n: 1 }, { severity: 'hard', n: 2 }, { severity: 'pricing', n: 3 }, { severity: 'hard', n: 4 }] as const;
    expect(byGroup(items, (i) => i).map((i) => i.n)).toEqual([2, 4, 1, 3]);
  });
});

describe('groupsOf', () => {
  it('leaves out empty groups', () => {
    expect(groupsOf([{ severity: 'hard' }, { severity: 'hard' }] as never[]).map((g) => [g.group, g.rules.length])).toEqual([['required', 2]]);
  });
});

describe('publishable', () => {
  it('leaves out rejected rules, which publishing deletes', () => {
    const rules = [rule({ id: 'a' }), rule({ id: 'b', reviewStatus: 'rejected' })];
    expect(publishable(rules).map((r) => r.id)).toEqual(['a']);
  });
});
