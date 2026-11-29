import { describe, expect, it } from 'vitest';
import { clause, rule, VERSION } from '../../../../test/version';
import { decisionsOf, putBackPatch } from '../decisions';

describe('decisionsOf', () => {
  it('gathers changed, decided, rejected and approved, listing added requirements with their sentence', () => {
    const added = rule({ id: 'r8', operator: 'manual', field: null, value: null, severity: 'manual_check', message: 'Check', reviewStatus: 'approved' });
    const changed = rule({ id: 'r9', operator: 'min', field: 'guarantor.fico', value: 720, severity: 'hard', reviewStatus: 'edited' });
    const rejected = rule({ id: 'r7', operator: 'min', field: 'loan.amount', value: 1, severity: 'hard', reviewStatus: 'rejected' });
    const d = decisionsOf({
      rules: [...VERSION.rules, added, changed, rejected],
      unmapped: [...VERSION.unmapped, clause({ id: 'c5', resolution: 'manual_check', resolvedRuleId: 'r8' })],
    });
    expect(d.changed.map((r) => r.id)).toEqual(['r9']);
    expect(d.sentences.map((s) => [s.clause.id, s.rule?.id ?? null])).toEqual([['c3', null], ['c5', 'r8']]);
    expect(d.rejected.map((r) => r.id)).toEqual(['r7']);
    expect(d.approved.map((r) => r.id)).toEqual(['r3']); // r8 is listed with its sentence, not here
    expect(d.count).toBe(5);
  });

  it('keeps a change listed as changed once a second reviewer approves it (D-070)', () => {
    const fico = rule({ id: 'r1', operator: 'min', field: 'guarantor.fico', value: 680, severity: 'hard' });
    const confirmed = rule({ id: 'r9', operator: 'min', field: 'guarantor.fico', value: 720, severity: 'hard', reviewStatus: 'approved', original: fico });
    const d = decisionsOf({ rules: [confirmed], unmapped: [] });
    expect(d.changed.map((r) => r.id)).toEqual(['r9']);
    expect(d.approved).toEqual([]);
  });
});

describe('decisionsOf, added rules', () => {
  it('lists rules the reviewer added on their own, and nowhere else (D-059)', () => {
    const added = rule({ id: 'r6', operator: 'min', field: 'guarantor.fico', value: 700, severity: 'hard', reviewStatus: 'edited', reviewerSource: 'Email', source: null });
    const d = decisionsOf({ rules: [...VERSION.rules, added], unmapped: [] });
    expect(d.added.map((r) => r.id)).toEqual(['r6']);
    expect(d.changed).toEqual([]);
  });
});

describe('putBackPatch', () => {
  it('restores the reading’s version for review again, or nothing when it wasn’t kept', () => {
    const original = rule({ id: 'x', operator: 'min', field: 'guarantor.fico', value: 700, severity: 'hard', flags: [{ code: 'model_note', message: 'n' }] });
    const { id: _i, original: _o, ...asRead } = original;
    const changed = rule({ id: 'r1', operator: 'min', field: 'guarantor.fico', value: 720, severity: 'soft', reviewStatus: 'edited', original: asRead });
    expect(putBackPatch(changed)).toMatchObject({ value: 700, severity: 'hard', reviewStatus: 'pending' });
    expect(putBackPatch(changed)).not.toHaveProperty('flags');
    expect(putBackPatch({ ...changed, original: null })).toBeNull();
  });
});
