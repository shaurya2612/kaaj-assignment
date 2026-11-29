/**
 * Undoing a decision on a clause in a draft (D-054): the clause is open again, and the rule the
 * decision added, if any, is removed, along with a question added for it that nothing else uses
 * (D-056).
 */
import { eq } from 'drizzle-orm';
import type { Database } from '../../client';
import { rules, unmappedClauses } from '../../schema';
import { requireDraft } from './draft-guard';
import { dropUnusedProvisionalFields } from './provisional-fields';
import { ConflictError, NotFoundError } from './errors';

export function reopenClause(db: Database, clauseId: string): Promise<void> {
  return db.transaction(async (tx) => {
    const [clause] = await tx.select().from(unmappedClauses).where(eq(unmappedClauses.id, clauseId));
    if (!clause) throw new NotFoundError('clause', clauseId);
    await requireDraft(tx, clause.policyVersionId);
    if (!clause.resolution) throw new ConflictError('not_resolved', 'this clause has no decision to undo');
    await tx
      .update(unmappedClauses)
      .set({ resolution: null, resolutionNote: null, resolvedRuleId: null, resolvedAt: null })
      .where(eq(unmappedClauses.id, clauseId));
    if (clause.resolvedRuleId) await tx.delete(rules).where(eq(rules.id, clause.resolvedRuleId));
    await dropUnusedProvisionalFields(tx, clause.policyVersionId);
  });
}
