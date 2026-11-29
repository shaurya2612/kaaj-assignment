/**
 * Copies any version into a new draft for the same lender (D-010): how a published policy is edited.
 * Programs, rules and clauses are copied with new ids; review states, flags and clause resolutions
 * are kept, with each resolved clause pointing at its copied rule.
 */
import { randomUUID } from 'node:crypto';
import { eq, max } from 'drizzle-orm';
import type { Database } from '../../client';
import { policyVersions, programs, rules, unmappedClauses } from '../../schema';
import { NotFoundError } from './errors';

export function cloneVersion(db: Database, versionId: string): Promise<{ policyVersionId: string; versionNo: number }> {
  return db.transaction(async (tx) => {
    const [source] = await tx.select().from(policyVersions).where(eq(policyVersions.id, versionId));
    if (!source) throw new NotFoundError('version', versionId);
    const [last] = await tx.select({ n: max(policyVersions.versionNo) }).from(policyVersions).where(eq(policyVersions.lenderId, source.lenderId));
    const versionNo = (last?.n ?? 0) + 1;
    const [copy] = await tx
      .insert(policyVersions)
      .values({
        lenderId: source.lenderId,
        versionNo,
        sourceDocumentId: source.sourceDocumentId,
        changeNote: `Copied from version ${source.versionNo}`,
        coreChecklist: source.coreChecklist,
      })
      .returning({ id: policyVersions.id });
    const policyVersionId = copy!.id;

    const programIds = new Map<string, string>();
    const sourcePrograms = await tx.select().from(programs).where(eq(programs.policyVersionId, versionId));
    if (sourcePrograms.length) {
      await tx.insert(programs).values(sourcePrograms.map(({ id, ...p }) => ({ ...p, id: programIds.set(id, randomUUID()).get(id)!, policyVersionId })));
    }
    const ruleIds = new Map<string, string>();
    const sourceRules = await tx.select().from(rules).where(eq(rules.policyVersionId, versionId));
    if (sourceRules.length) {
      await tx.insert(rules).values(
        sourceRules.map(({ id, createdAt: _c, updatedAt: _u, ...r }) => ({
          ...r,
          id: ruleIds.set(id, randomUUID()).get(id)!,
          policyVersionId,
          programId: r.programId ? programIds.get(r.programId)! : null,
          originalRule: null, // a new draft starts from the rules as they stand (D-054)
        })),
      );
    }
    const clauses = await tx.select().from(unmappedClauses).where(eq(unmappedClauses.policyVersionId, versionId));
    if (clauses.length) {
      await tx.insert(unmappedClauses).values(
        clauses.map(({ id: _id, ...c }) => ({ ...c, policyVersionId, resolvedRuleId: c.resolvedRuleId ? (ruleIds.get(c.resolvedRuleId) ?? null) : null })),
      );
    }
    return { policyVersionId, versionNo };
  });
}
