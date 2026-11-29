/**
 * Adding, replacing and deleting rules in a draft (D-010). Rules arrive in the portable shape, with
 * their program given by key; callers validate them with the core schema first.
 */
import type { Rule } from '@lender-match/core';
import { and, eq, max } from 'drizzle-orm';
import type { Database } from '../../client';
import { rules } from '../../schema';
import { ruleRow } from '../policy-rows';
import { programIdFor, requireDraft, type Tx } from './draft-guard';
import { NotFoundError } from './errors';

async function findRule(tx: Tx, ruleId: string) {
  const [row] = await tx.select({ id: rules.id, versionId: rules.policyVersionId, position: rules.position }).from(rules).where(eq(rules.id, ruleId));
  if (!row) throw new NotFoundError('rule', ruleId);
  return row;
}

/** Inserts a rule after the version's last one; usable inside another transaction. */
export async function insertRule(tx: Tx, versionId: string, rule: Rule): Promise<string> {
  await requireDraft(tx, versionId);
  const programId = await programIdFor(tx, versionId, rule.program);
  const [last] = await tx.select({ n: max(rules.position) }).from(rules).where(eq(rules.policyVersionId, versionId));
  const [row] = await tx.insert(rules).values(ruleRow(rule, versionId, programId, (last?.n ?? -1) + 1)).returning({ id: rules.id });
  return row!.id;
}

export const addRule = (db: Database, versionId: string, rule: Rule): Promise<string> => db.transaction((tx) => insertRule(tx, versionId, rule));

/** Replaces a rule's content, keeping its id and position. */
export function updateRule(db: Database, ruleId: string, rule: Rule): Promise<void> {
  return db.transaction(async (tx) => {
    const found = await findRule(tx, ruleId);
    await requireDraft(tx, found.versionId);
    const programId = await programIdFor(tx, found.versionId, rule.program);
    await tx.update(rules).set({ ...ruleRow(rule, found.versionId, programId, found.position), updatedAt: new Date() }).where(eq(rules.id, ruleId));
  });
}

export function deleteRule(db: Database, ruleId: string): Promise<void> {
  return db.transaction(async (tx) => {
    const found = await findRule(tx, ruleId);
    await requireDraft(tx, found.versionId);
    await tx.delete(rules).where(and(eq(rules.id, ruleId), eq(rules.policyVersionId, found.versionId)));
  });
}

/** The version a rule belongs to, so the API can load its context before editing. */
export async function versionOfRule(db: Database, ruleId: string): Promise<string> {
  return (await db.transaction((tx) => findRule(tx, ruleId))).versionId;
}
