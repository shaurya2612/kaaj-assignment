import { FieldDefinition, Rule } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import { saveTestDraft, useTestDb } from '../../../../test/helpers';
import { createCatalogRepo } from '../../catalog-repo';
import { deleteRule, updateRule } from '../edit-rules';
import { loadVersion } from '../load-version';
import { publishVersion } from '../publish-version';
import { reopenClause } from '../reopen-clause';
import { resolveClause } from '../resolve-clause';

const homeowner = FieldDefinition.parse({ key: 'guarantor.owns_home', label: 'Owns home', question: 'Own a home?', inputType: 'boolean', tier: 'extended', scope: 'profile' });
const onHomeowner = Rule.parse({ program: null, operator: 'is_true', field: 'guarantor.owns_home', severity: 'hard' });

describe('provisional fields (D-056)', () => {
  const db = useTestDb();
  const repo = createCatalogRepo(db);
  /** A draft whose clause has been turned into a rule on a new provisional question. */
  const setup = async () => {
    const { policyVersionId } = await saveTestDraft(db);
    const clause = (await loadVersion(db, policyVersionId)).unmapped[0]!;
    await repo.createField(homeowner, policyVersionId);
    const { resolvedRuleId } = await resolveClause(db, clause.id, { resolution: 'new_field', rule: onHomeowner });
    return { policyVersionId, clauseId: clause.id, ruleId: resolvedRuleId! };
  };
  const keys = async (versionId?: string) => (await repo.listFields(versionId)).map((f) => f.key);

  it('shows a provisional question only inside the draft that added it', async () => {
    const { policyVersionId } = await setup();
    expect(await keys()).not.toContain('guarantor.owns_home');
    expect(await keys(policyVersionId)).toContain('guarantor.owns_home');
    expect((await repo.allFields()).map((f) => f.key)).toContain('guarantor.owns_home');
  });

  it('deletes the question when the decision that used it is undone', async () => {
    const { clauseId } = await setup();
    await reopenClause(db, clauseId);
    expect((await repo.allFields()).map((f) => f.key)).not.toContain('guarantor.owns_home');
  });

  it('deletes the question with the only rule that used it', async () => {
    const { ruleId } = await setup();
    await deleteRule(db, ruleId);
    expect((await repo.allFields()).map((f) => f.key)).not.toContain('guarantor.owns_home');
  });

  it('activates the question on publishing', async () => {
    const { policyVersionId } = await setup();
    await publishVersion(db, policyVersionId);
    expect((await repo.listFields()).find((f) => f.key === 'guarantor.owns_home')).toMatchObject({ status: 'active' });
  });

  it('drops the question at publish when its only rule was rejected', async () => {
    const { policyVersionId, ruleId } = await setup();
    await updateRule(db, ruleId, { ...onHomeowner, reviewStatus: 'rejected', source: { page: 1, quote: 'Homeowners only' } });
    await publishVersion(db, policyVersionId);
    expect((await repo.allFields()).map((f) => f.key)).not.toContain('guarantor.owns_home');
  });
});
