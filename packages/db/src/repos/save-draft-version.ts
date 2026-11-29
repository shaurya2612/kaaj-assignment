/**
 * Saves an extracted policy as the lender's next draft version, in one transaction (D-010, D-049).
 * Idempotent: a second save for the same extraction run returns the draft the first one made. The
 * lender is the document's, or found or created from the extracted name, and is then recorded on
 * the document.
 */
import type { Policy } from '@lender-match/core';
import { eq, max } from 'drizzle-orm';
import type { Database } from '../client';
import { lenders, policyDocuments, policyVersions, programs, rules, unmappedClauses } from '../schema';
import { clauseRows, programRows, ruleRows } from './policy-rows';

export type DraftInput = { policy: Policy; documentId: string; extractionRunId: string; changeNote?: string | null };
export type SavedDraft = { policyVersionId: string; lenderId: string; versionNo: number; created: boolean };

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

async function lenderFor(tx: Tx, documentId: string, policy: Policy): Promise<string> {
  const [doc] = await tx.select({ lenderId: policyDocuments.lenderId }).from(policyDocuments).where(eq(policyDocuments.id, documentId));
  if (!doc) throw new Error(`document ${documentId} not found`);
  if (doc.lenderId) return doc.lenderId;
  await tx.insert(lenders).values(policy.lender).onConflictDoNothing({ target: lenders.slug });
  const [lender] = await tx.select({ id: lenders.id }).from(lenders).where(eq(lenders.slug, policy.lender.slug));
  await tx.update(policyDocuments).set({ lenderId: lender!.id }).where(eq(policyDocuments.id, documentId));
  return lender!.id;
}

export function saveDraftVersion(db: Database, input: DraftInput): Promise<SavedDraft> {
  return db.transaction(async (tx) => {
    const [existing] = await tx.select().from(policyVersions).where(eq(policyVersions.extractionRunId, input.extractionRunId));
    if (existing) return { policyVersionId: existing.id, lenderId: existing.lenderId, versionNo: existing.versionNo, created: false };

    const lenderId = await lenderFor(tx, input.documentId, input.policy);
    const [last] = await tx.select({ n: max(policyVersions.versionNo) }).from(policyVersions).where(eq(policyVersions.lenderId, lenderId));
    const versionNo = (last?.n ?? 0) + 1;
    const [version] = await tx
      .insert(policyVersions)
      .values({
        lenderId,
        versionNo,
        sourceDocumentId: input.documentId,
        extractionRunId: input.extractionRunId,
        changeNote: input.changeNote ?? null,
        coreChecklist: input.policy.coreChecklist,
      })
      .returning({ id: policyVersions.id });
    const policyVersionId = version!.id;

    const saved = input.policy.programs.length
      ? await tx.insert(programs).values(programRows(input.policy, policyVersionId)).returning({ id: programs.id, key: programs.key })
      : [];
    const ruleValues = ruleRows(input.policy, policyVersionId, new Map(saved.map((p) => [p.key, p.id])));
    if (ruleValues.length) await tx.insert(rules).values(ruleValues);
    const clauseValues = clauseRows(input.policy, policyVersionId);
    if (clauseValues.length) await tx.insert(unmappedClauses).values(clauseValues);
    return { policyVersionId, lenderId, versionNo, created: true };
  });
}
