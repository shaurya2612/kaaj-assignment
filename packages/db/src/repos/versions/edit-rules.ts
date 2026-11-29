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
import { dropUnusedProvisionalFields } from './provisional-fields';

async function findRule(tx: Tx, ruleId: string) {
  const [row] = await tx.select({ id: rules.id, versionId: rules.policyVersionId, position: rules.position }).from(rules).where(eq(rules.id, ruleId));
  if (!row) throw new NotFoundError('rule', ruleId);
  return row;
}

/** Inserts a rule after the version's last one; usable inside another transaction. */
export async function insertRule(tx: Tx, versionId: string, rule: Rule, reviewerSource: string | null = null): Promise<string> {
  await requireDraft(tx, versionId);
  const programId = await programIdFor(tx, versionId, rule.program);
  const [last] = await tx.select({ n: max(rules.position) }).from(rules).where(eq(rules.policyVersionId, versionId));
  const [row] = await tx.insert(rules).values({ ...ruleRow(rule, versionId, programId, (last?.n ?? -1) + 1), reviewerSource }).returning({ id: rules.id });
  return row!.id;
}

/** `reviewerSource` says where a rule a reviewer added without a PDF sentence comes from (D-059). */
export const addRule = (db: Database, versionId: string, rule: Rule, reviewerSource: string | null = null): Promise<string> =>
  db.transaction((tx) => insertRule(tx, versionId, rule, reviewerSource));

/**
 * Replaces a rule's content, keeping its id and position. `original` sets the rule as first read
 * (D-054): a rule to keep, null to clear it, or left out to keep what is stored.
 */
export function updateRule(db: Database, ruleId: string, rule: Rule, original?: Rule | null): Promise<void> {
  return db.transaction(async (tx) => {
    const found = await findRule(tx, ruleId);
    await requireDraft(tx, found.versionId);
    const programId = await programIdFor(tx, found.versionId, rule.program);
    const row = { ...ruleRow(rule, found.versionId, programId, found.position), updatedAt: new Date() };
    await tx.update(rules).set(original === undefined ? row : { ...row, originalRule: original }).where(eq(rules.id, ruleId));
  });
}

export function deleteRule(db: Database, ruleId: string): Promise<void> {
  return db.transaction(async (tx) => {
    const found = await findRule(tx, ruleId);
    await requireDraft(tx, found.versionId);
    await tx.delete(rules).where(and(eq(rules.id, ruleId), eq(rules.policyVersionId, found.versionId)));
    await dropUnusedProvisionalFields(tx, found.versionId); // a question only this rule used goes too (D-056)
  });
}

/** The version a rule belongs to, so the API can load its context before editing. */
export async function versionOfRule(db: Database, ruleId: string): Promise<string> {
  return (await db.transaction((tx) => findRule(tx, ruleId))).versionId;
}
