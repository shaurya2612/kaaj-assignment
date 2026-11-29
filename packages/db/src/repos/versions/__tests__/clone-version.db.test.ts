import type { Rule } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import { saveTestDraft, useTestDb } from '../../../../test/helpers';
import { cloneVersion } from '../clone-version';
import { loadVersion } from '../load-version';
import { resolveClause } from '../resolve-clause';
import { addRule, updateRule } from '../edit-rules';

describe('cloneVersion', () => {
  const db = useTestDb();

  it('copies programs, rules and clauses into the next draft, keeping review state and resolutions', async () => {
    const { policyVersionId } = await saveTestDraft(db);
    const source = await loadVersion(db, policyVersionId);
    await resolveClause(db, source.unmapped[0]!.id, { resolution: 'manual_check' });
    const before = await loadVersion(db, policyVersionId);

    const { policyVersionId: copyId, versionNo } = await cloneVersion(db, policyVersionId);
    expect(versionNo).toBe(2);
    const copy = await loadVersion(db, copyId);
    expect(copy).toMatchObject({ status: 'draft', changeNote: 'Copied from version 1', extractionRunId: null });
    expect(copy.rules.map((r) => [r.program, r.value])).toEqual(before.rules.map((r) => [r.program, r.value]));
    expect(copy.rules.map((r) => r.id)).not.toEqual(before.rules.map((r) => r.id));
    const manual = copy.rules.find((r) => r.operator === 'manual')!;
    expect(copy.unmapped[0]).toMatchObject({ resolution: 'manual_check', resolvedRuleId: manual.id });
  });

  it('keeps a reviewer-added rule’s source, but starts without kept originals (D-054, D-059)', async () => {
    const { policyVersionId } = await saveTestDraft(db);
    const [first] = (await loadVersion(db, policyVersionId)).rules;
    const { id, original: _o, reviewerSource: _r, ...asRead } = first!;
    const min = asRead as Extract<Rule, { operator: 'min' }>;
    await updateRule(db, id, { ...min, value: 700 }, asRead);
    await addRule(db, policyVersionId, { ...min, value: 800, source: null }, 'Lender email');
    const { policyVersionId: clone } = await cloneVersion(db, policyVersionId);
    const rules = (await loadVersion(db, clone)).rules;
    expect(rules.every((r) => r.original === null)).toBe(true);
    expect(rules.at(-1)).toMatchObject({ value: 800, reviewerSource: 'Lender email' });
  });

  it('404s for an unknown version', async () => {
    await expect(cloneVersion(db, '00000000-0000-4000-8000-000000000000')).rejects.toMatchObject({ name: 'NotFoundError' });
  });
});
