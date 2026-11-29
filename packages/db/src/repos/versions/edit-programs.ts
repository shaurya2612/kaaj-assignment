/**
 * Adding, replacing and deleting programs in a draft (D-010, D-020). A program's key is unique within
 * its version. A program that still has rules can't be deleted: the reviewer moves or deletes them
 * first, so no rule disappears as a side effect.
 */
import type { Program } from '@lender-match/core';
import { eq } from 'drizzle-orm';
import type { Database } from '../../client';
import { programs, rules } from '../../schema';
import { programRow } from '../policy-rows';
import { requireDraft, type Tx } from './draft-guard';
import { ConflictError, NotFoundError } from './errors';

async function findProgram(tx: Tx, programId: string) {
  const [row] = await tx.select().from(programs).where(eq(programs.id, programId));
  if (!row) throw new NotFoundError('program', programId);
  return row;
}

async function assertKeyFree(tx: Tx, versionId: string, key: string, exceptId?: string) {
  const taken = await tx.select({ id: programs.id, key: programs.key }).from(programs).where(eq(programs.policyVersionId, versionId));
  if (taken.some((p) => p.key === key && p.id !== exceptId)) throw new ConflictError('duplicate', `a program with key "${key}" already exists`);
}

export function addProgram(db: Database, versionId: string, program: Program): Promise<string> {
  return db.transaction(async (tx) => {
    await requireDraft(tx, versionId);
    await assertKeyFree(tx, versionId, program.key);
    const [row] = await tx.insert(programs).values(programRow(program, versionId)).returning({ id: programs.id });
    return row!.id;
  });
}

export function updateProgram(db: Database, programId: string, program: Program): Promise<void> {
  return db.transaction(async (tx) => {
    const found = await findProgram(tx, programId);
    await requireDraft(tx, found.policyVersionId);
    await assertKeyFree(tx, found.policyVersionId, program.key, programId);
    await tx.update(programs).set(programRow(program, found.policyVersionId)).where(eq(programs.id, programId));
  });
}

export function deleteProgram(db: Database, programId: string): Promise<void> {
  return db.transaction(async (tx) => {
    const found = await findProgram(tx, programId);
    await requireDraft(tx, found.policyVersionId);
    const used = await tx.$count(rules, eq(rules.programId, programId));
    if (used) throw new ConflictError('program_in_use', `program "${found.key}" still has ${used} rule(s); move or delete them first`);
    await tx.delete(programs).where(eq(programs.id, programId));
  });
}

export async function versionOfProgram(db: Database, programId: string): Promise<string> {
  return (await db.transaction((tx) => findProgram(tx, programId))).policyVersionId;
}
