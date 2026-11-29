import { describe, expect, it } from 'vitest';
import { saveTestDraft, useTestDb } from '../../../../test/helpers';
import { loadVersion } from '../load-version';
import { publishVersion } from '../publish-version';
import { reopenClause } from '../reopen-clause';
import { resolveClause } from '../resolve-clause';

describe('reopenClause', () => {
  const db = useTestDb();

  it('opens the clause again and removes the rule its decision added', async () => {
    const { policyVersionId } = await saveTestDraft(db);
    const clause = (await loadVersion(db, policyVersionId)).unmapped[0]!;
    const { resolvedRuleId } = await resolveClause(db, clause.id, { resolution: 'manual_check' });
    await reopenClause(db, clause.id);
    const view = await loadVersion(db, policyVersionId);
    expect(view.unmapped[0]).toMatchObject({ resolution: null, resolutionNote: null, resolvedRuleId: null, resolvedAt: null });
    expect(view.rules.some((r) => r.id === resolvedRuleId)).toBe(false);
  });

  it('refuses a clause with no decision, and any change once published', async () => {
    const { policyVersionId } = await saveTestDraft(db);
    const clause = (await loadVersion(db, policyVersionId)).unmapped[0]!;
    await expect(reopenClause(db, clause.id)).rejects.toMatchObject({ code: 'not_resolved' });
    await resolveClause(db, clause.id, { resolution: 'dismissed', note: 'n' });
    await publishVersion(db, policyVersionId);
    await expect(reopenClause(db, clause.id)).rejects.toMatchObject({ code: 'not_draft' });
  });
});
