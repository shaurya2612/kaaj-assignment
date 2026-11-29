import { describe, expect, it } from 'vitest';
import { SEED, seedInput } from '../../../test/lender-seed';
import { LenderSeed, policyFields, seedPolicyOf, toLenderSeed } from '../lender-seed';
import type { VersionView } from '../../repos/versions/load-version';

describe('LenderSeed', () => {
  it('accepts a reviewed policy with its decisions, notes and questions', () => {
    expect(SEED.decisions).toEqual([
      { clause: 0, resolution: 'new_field', note: null, rule: 2 },
      { clause: 2, resolution: 'dismissed', note: 'Boilerplate, not a rule.', rule: null },
    ]);
  });

  it('refuses decisions and notes that point at nothing', () => {
    const bad = LenderSeed.safeParse(seedInput({ decisions: [{ clause: 9, resolution: 'dismissed', rule: 9 }], reviewerSources: [{ rule: 9, note: 'x' }] }));
    expect(bad.success).toBe(false);
    expect(bad.error!.issues.map((i) => i.path.join('.'))).toEqual(['decisions.0.clause', 'decisions.0.rule', 'reviewerSources.0.rule']);
  });

  it('names its guideline file as a plain markdown file name', () => {
    expect(LenderSeed.safeParse(seedInput({ guidelineFile: '../secret.md' })).success).toBe(false);
  });
});

describe('policyFields', () => {
  it('collects the fields rules and program conditions read', () => {
    const policy = { ...SEED.policy, programs: [{ ...SEED.policy.programs[0]!, appliesWhen: { '>=': [{ var: 'business.years_in_business' }, 2] } }] };
    expect([...policyFields(policy)].sort()).toEqual(['business.years_in_business', 'guarantor.fico', 'guarantor.owns_home', 'loan.amount']);
  });
});

describe('seedPolicyOf', () => {
  it('keeps only the sentences that needed a decision', () => {
    expect(seedPolicyOf(SEED.policy).unmapped.map((c) => c.source.quote)).toEqual(['Homeownership required', 'Subject to credit approval']);
  });
});

describe('toLenderSeed', () => {
  it('turns a published version into seed data, with decisions and notes by position', () => {
    const view = {
      lender: { id: 'l', ...SEED.policy.lender },
      programs: SEED.policy.programs.map((p) => ({ ...p, id: `p-${p.key}` })),
      rules: SEED.policy.rules.map((r, i) => ({ ...r, id: `r${i}`, original: null, reviewerSource: i === 3 ? 'Lender email, 1 Dec' : null })),
      unmapped: SEED.policy.unmapped.map((c, i) => ({
        ...c,
        id: `c${i}`,
        resolution: i === 0 ? 'new_field' : i === 2 ? 'dismissed' : null,
        resolutionNote: i === 2 ? 'Boilerplate, not a rule.' : null,
        resolvedRuleId: i === 0 ? 'r2' : null,
        resolvedAt: null,
      })),
      coreChecklist: [],
    } as unknown as VersionView;
    const unused = { ...SEED.fields[0]!, key: 'loan.unused', label: 'Unused' };
    const core = { ...SEED.fields[0]!, key: 'guarantor.fico', tier: 'core' as const };
    const fromUpload = { ...SEED.fields[0]!, createdFromDocumentId: '7d2996fd-68e9-407f-882b-17eee6223004' };
    const seed = toLenderSeed(view, [fromUpload, unused, core], 'north_bank.md');
    // The "Call us anytime" text isn't kept, so the dismissed clause moves up one place.
    expect(seed).toEqual({ ...SEED, policy: seedPolicyOf(SEED.policy), decisions: [SEED.decisions[0], { ...SEED.decisions[1], clause: 1 }] });
  });
});
