import { Rule } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import { saveTestDraft, useTestDb } from '../../../../test/helpers';
import { loadVersion } from '../load-version';
import { resolveClause, versionOfClause } from '../resolve-clause';

const firstClause = async (db: Parameters<typeof loadVersion>[0], versionId: string) => (await loadVersion(db, versionId)).unmapped[0]!;

describe('resolveClause', () => {
  const db = useTestDb();

  it('dismisses with a reason, and refuses an empty one', async () => {
    const { policyVersionId } = await saveTestDraft(db);
    const clause = await firstClause(db, policyVersionId);
    await expect(resolveClause(db, clause.id, { resolution: 'dismissed', note: ' ' })).rejects.toMatchObject({ name: 'InvalidError' });
    expect(await resolveClause(db, clause.id, { resolution: 'dismissed', note: 'not ours' })).toEqual({ resolvedRuleId: null });
    expect(await firstClause(db, policyVersionId)).toMatchObject({ resolution: 'dismissed', resolutionNote: 'not ours', resolvedAt: expect.any(Date) });
  });

  it('makes a manual-check rule quoting the clause, linked from it', async () => {
    const { policyVersionId } = await saveTestDraft(db);
    const clause = await firstClause(db, policyVersionId);
    const { resolvedRuleId } = await resolveClause(db, clause.id, { resolution: 'manual_check' });
    const view = await loadVersion(db, policyVersionId);
    expect(view.rules.find((r) => r.id === resolvedRuleId)).toMatchObject({ operator: 'manual', message: 'homeownership', source: { page: 1, quote: 'Homeowners only' } });
    expect(view.unmapped[0]!.resolvedRuleId).toBe(resolvedRuleId);
  });

  it('adds the given rule for new_field, and refuses a second resolution', async () => {
    const { policyVersionId } = await saveTestDraft(db);
    const clause = await firstClause(db, policyVersionId);
    const rule = Rule.parse({ program: null, operator: 'min', field: 'loan.amount', value: 1000, severity: 'hard' });
    const { resolvedRuleId } = await resolveClause(db, clause.id, { resolution: 'new_field', rule });
    expect((await loadVersion(db, policyVersionId)).rules.find((r) => r.id === resolvedRuleId)).toMatchObject({ value: 1000, source: { quote: 'Homeowners only' } });
    await expect(resolveClause(db, clause.id, { resolution: 'manual_check' })).rejects.toMatchObject({ code: 'already_resolved' });
  });
});

describe('versionOfClause', () => {
  const db = useTestDb();

  it("gives the clause's version, or 404s", async () => {
    const { policyVersionId } = await saveTestDraft(db);
    expect(await versionOfClause(db, (await firstClause(db, policyVersionId)).id)).toBe(policyVersionId);
    await expect(versionOfClause(db, '00000000-0000-4000-8000-000000000000')).rejects.toMatchObject({ name: 'NotFoundError' });
  });
});
