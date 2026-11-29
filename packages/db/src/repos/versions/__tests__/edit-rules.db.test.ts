import { Rule } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import { saveTestDraft, useTestDb } from '../../../../test/helpers';
import { addRule, deleteRule, updateRule, versionOfRule } from '../edit-rules';
import { loadVersion, toPortablePolicy } from '../load-version';

const rule = (value: number, program: string | null = 'gold') => Rule.parse({ program, operator: 'min', field: 'guarantor.fico', value, severity: 'hard' });

describe('addRule', () => {
  const db = useTestDb();

  it('adds a rule after the last one, on its program', async () => {
    const { policyVersionId } = await saveTestDraft(db);
    const id = await addRule(db, policyVersionId, rule(760, 'silver'));
    const view = await loadVersion(db, policyVersionId);
    expect(view.rules.at(-1)).toMatchObject({ id, program: 'silver', value: 760, reviewerSource: null });
  });

  it('keeps where a reviewer-added rule comes from, outside the portable policy (D-059)', async () => {
    const { policyVersionId } = await saveTestDraft(db);
    await addRule(db, policyVersionId, rule(760, null), 'Lender email, 3 Dec');
    const view = await loadVersion(db, policyVersionId);
    expect(view.rules.at(-1)).toMatchObject({ value: 760, reviewerSource: 'Lender email, 3 Dec' });
    expect('reviewerSource' in toPortablePolicy(view).rules.at(-1)!).toBe(false);
  });
});

describe('updateRule', () => {
  const db = useTestDb();

  it("replaces a rule's content in place, keeping its id and position", async () => {
    const { policyVersionId } = await saveTestDraft(db);
    const [first] = (await loadVersion(db, policyVersionId)).rules;
    await updateRule(db, first!.id, rule(700, null));
    const after = (await loadVersion(db, policyVersionId)).rules;
    expect(after[0]).toMatchObject({ id: first!.id, program: null, value: 700 });
    expect(await versionOfRule(db, first!.id)).toBe(policyVersionId);
  });

  it('keeps the original rule when given, leaves it when not, and clears it with null (D-054)', async () => {
    const { policyVersionId } = await saveTestDraft(db);
    const [first] = (await loadVersion(db, policyVersionId)).rules;
    const { id, original: _o, ...asRead } = first!;
    expect(first!.original).toBeNull();
    await updateRule(db, id, rule(700, null), asRead);
    await updateRule(db, id, rule(710, null));
    const changed = (await loadVersion(db, policyVersionId)).rules[0]!;
    expect(changed).toMatchObject({ value: 710, original: { value: asRead.value } });
    await updateRule(db, id, asRead, null);
    expect((await loadVersion(db, policyVersionId)).rules[0]!.original).toBeNull();
  });
});

describe('deleteRule', () => {
  const db = useTestDb();

  it('deletes a rule, and 404s for one that is gone', async () => {
    const { policyVersionId } = await saveTestDraft(db);
    const [first] = (await loadVersion(db, policyVersionId)).rules;
    await deleteRule(db, first!.id);
    expect((await loadVersion(db, policyVersionId)).rules).toHaveLength(2);
    await expect(deleteRule(db, first!.id)).rejects.toMatchObject({ name: 'NotFoundError' });
  });
});
