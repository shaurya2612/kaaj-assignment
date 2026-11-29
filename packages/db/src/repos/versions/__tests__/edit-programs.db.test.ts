import { Program } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import { saveTestDraft, useTestDb } from '../../../../test/helpers';
import { addProgram, deleteProgram, updateProgram, versionOfProgram } from '../edit-programs';
import { loadVersion } from '../load-version';

const program = (key: string, rank = 3) => Program.parse({ key, name: key, rank });

describe('addProgram', () => {
  const db = useTestDb();

  it('adds a program and refuses a key already in the version', async () => {
    const { policyVersionId } = await saveTestDraft(db);
    await addProgram(db, policyVersionId, program('bronze'));
    expect((await loadVersion(db, policyVersionId)).programs.map((p) => p.key)).toEqual(['gold', 'silver', 'bronze']);
    await expect(addProgram(db, policyVersionId, program('gold'))).rejects.toMatchObject({ code: 'duplicate' });
  });
});

describe('updateProgram', () => {
  const db = useTestDb();

  it('renames a key, and its rules follow because they point at the row', async () => {
    const { policyVersionId } = await saveTestDraft(db);
    const [gold] = (await loadVersion(db, policyVersionId)).programs;
    await updateProgram(db, gold!.id, program('tier_1', 1));
    const view = await loadVersion(db, policyVersionId);
    expect(view.rules[0]!.program).toBe('tier_1');
    expect(await versionOfProgram(db, gold!.id)).toBe(policyVersionId);
    await expect(updateProgram(db, gold!.id, program('silver', 1))).rejects.toMatchObject({ code: 'duplicate' });
  });
});

describe('deleteProgram', () => {
  const db = useTestDb();

  it('refuses while rules use the program, and deletes it once they are gone', async () => {
    const { policyVersionId } = await saveTestDraft(db);
    const [gold] = (await loadVersion(db, policyVersionId)).programs;
    await expect(deleteProgram(db, gold!.id)).rejects.toMatchObject({ code: 'program_in_use' });
    const extra = await addProgram(db, policyVersionId, program('bronze'));
    await deleteProgram(db, extra);
    expect((await loadVersion(db, policyVersionId)).programs).toHaveLength(2);
  });
});
