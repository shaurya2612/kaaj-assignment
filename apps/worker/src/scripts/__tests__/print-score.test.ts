import { describe, expect, it, vi } from 'vitest';
import { printScore } from '../print-score';

describe('printScore', () => {
  it('prints the rule score and each difference', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const rule = { program: null, operator: 'min', field: 'guarantor.fico', value: 700, appliesWhen: null, severity: 'hard' };
    const policy = (value: number) => ({ programs: [], rules: [{ ...rule, value }], unmapped: [], notRequirements: [], coreChecklist: [] });
    printScore(policy(700), policy(680));
    const out = log.mock.calls.map((c) => c.join(' ')).join('\n');
    log.mockRestore();
    expect(out).toContain('Rules: 0/1 exact, 1 close, 0 missing, 0 extra (extracted 1)');
    expect(out).toContain('got 680');
    expect(out).toContain('Core checklist: 0/0 agree');
  });
});
