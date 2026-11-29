import { describe, expect, it } from 'vitest';
import { diffPolicies, programName } from '../diff-policies';
import { Policy, type PolicyInput } from '../policy';

type RuleInput = PolicyInput['rules'][number];
const fico = (program: string | null, value: number, extra: Partial<RuleInput> = {}): RuleInput =>
  ({ program, operator: 'min', field: 'guarantor.fico', value, severity: 'hard', ...extra }) as RuleInput;
const policy = (programs: PolicyInput['programs'], rules: RuleInput[]) => Policy.parse({ lender: { slug: 'x', name: 'X' }, programs, rules });

const published = policy(
  [{ key: 'gold', name: 'Gold', rank: 1 }, { key: 'silver', name: 'Silver', rank: 2 }],
  [fico('gold', 720), fico('silver', 680), fico(null, 600, { appliesWhen: { '==': [{ var: 'credit.paynet' }, null] } })],
);

describe('programName', () => {
  it('ignores case and spacing', () => {
    expect(programName('  Tier   1 ')).toBe(programName('tier 1'));
  });
});

describe('diffPolicies', () => {
  it('finds nothing when only keys, review state, quotes and flags differ (D-048)', () => {
    const draft = policy(
      [{ key: 'tier_gold', name: 'GOLD', rank: 1 }, { key: 'tier_silver', name: 'Silver', rank: 2 }],
      [
        fico('tier_gold', 720, { source: { page: 3, quote: 'FICO 720' }, flags: [{ code: 'x', message: 'y' }], reviewStatus: 'approved' }),
        fico('tier_silver', 680, { confidence: 40 }),
        fico(null, 600, { appliesWhen: { '==': [{ var: 'credit.paynet' }, null] } }),
      ],
    );
    expect(diffPolicies(published, draft)).toEqual({
      programs: { added: [], removed: [], changed: [] },
      rules: { added: [], removed: [], changed: [], unchanged: 3 },
    });
  });

  it('reports changed values and severities on the same rule', () => {
    const draft = policy(published.programs, [fico('gold', 740), fico('silver', 680, { severity: 'soft' }), published.rules[2]!]);
    const { rules } = diffPolicies(published, draft);
    expect(rules.changed.map((c) => [c.before.value, c.after.value, c.changed])).toEqual([
      [720, 740, ['value']],
      [680, 680, ['severity']],
    ]);
    expect(rules.unchanged).toBe(1);
  });

  it('treats a rule under a different condition or program as removed and added', () => {
    const draft = policy(published.programs, [fico('gold', 720), fico('gold', 680), fico(null, 600)]);
    const { rules } = diffPolicies(published, draft);
    expect(rules.removed.map((r) => [r.program, r.value])).toEqual([['silver', 680], [null, 600]]);
    expect(rules.added.map((r) => [r.program, r.value])).toEqual([['gold', 680], [null, 600]]);
  });

  it('matches programs by name, reporting added, removed and changed ones', () => {
    const draft = policy(
      [{ key: 'gold', name: 'Gold', rank: 1, rateNote: 'From 7.5%' }, { key: 'bronze', name: 'Bronze', rank: 3 }],
      [fico('gold', 720), fico('bronze', 650)],
    );
    const { programs, rules } = diffPolicies(published, draft);
    expect(programs.added.map((p) => p.name)).toEqual(['Bronze']);
    expect(programs.removed.map((p) => p.name)).toEqual(['Silver']);
    expect(programs.changed.map((c) => [c.after.name, c.changed])).toEqual([['Gold', ['rateNote']]]);
    expect(rules.added.map((r) => r.program)).toEqual(['bronze']);
  });

  it('pairs repeated rules with equal ones first, so a reordering is not a change', () => {
    const docs = (documents: string[]): RuleInput =>
      ({ program: null, operator: 'require_docs', field: null, value: { documents }, severity: 'doc_requirement', message: documents.join(', ') }) as RuleInput;
    const before = policy([], [docs(['Invoice']), docs(['Tax returns'])]);
    const after = policy([], [docs(['Tax returns']), docs(['Invoice', 'Title'])]);
    const { rules } = diffPolicies(before, after);
    expect(rules.unchanged).toBe(1);
    expect(rules.changed.map((c) => c.changed)).toEqual([['value', 'message']]);
  });
});
