/**
 * Resolving a clause in a draft (D-014, D-038, D-050): dismiss it with a reason, turn it into an
 * underwriter-review rule, or replace it with a rule the reviewer wrote on an existing field
 * (`new_field`, which covers a field just created too). The new rule is linked from the clause.
 */
import { Rule } from '@lender-match/core';
import { eq } from 'drizzle-orm';
import type { Database } from '../../client';
import { unmappedClauses } from '../../schema';
import { requireDraft } from './draft-guard';
import { insertRule } from './edit-rules';
import { ConflictError, InvalidError, NotFoundError } from './errors';

export type Resolution =
  | { resolution: 'dismissed'; note: string }
  | { resolution: 'manual_check'; note?: string | null }
  | { resolution: 'new_field'; rule: Rule; note?: string | null };

/** The version a clause belongs to, so the API can load its context before resolving it. */
export async function versionOfClause(db: Database, clauseId: string): Promise<string> {
  const [clause] = await db.select({ versionId: unmappedClauses.policyVersionId }).from(unmappedClauses).where(eq(unmappedClauses.id, clauseId));
  if (!clause) throw new NotFoundError('clause', clauseId);
  return clause.versionId;
}

export function resolveClause(db: Database, clauseId: string, input: Resolution): Promise<{ resolvedRuleId: string | null }> {
  return db.transaction(async (tx) => {
    const [clause] = await tx.select().from(unmappedClauses).where(eq(unmappedClauses.id, clauseId));
    if (!clause) throw new NotFoundError('clause', clauseId);
    await requireDraft(tx, clause.policyVersionId);
    if (clause.resolution) throw new ConflictError('already_resolved', `this clause was already resolved as ${clause.resolution}`);

    const source = { page: clause.sourcePage, quote: clause.sourceQuote };
    let resolvedRuleId: string | null = null;
    if (input.resolution === 'dismissed') {
      if (!input.note.trim()) throw new InvalidError('dismissing a clause needs a reason');
    } else if (input.resolution === 'manual_check') {
      const message = input.note?.trim() || clause.term || clause.sourceQuote;
      const rule = Rule.parse({ program: null, operator: 'manual', field: null, severity: 'manual_check', message, source, reviewStatus: 'approved' });
      resolvedRuleId = await insertRule(tx, clause.policyVersionId, rule);
    } else {
      resolvedRuleId = await insertRule(tx, clause.policyVersionId, { ...input.rule, source: input.rule.source ?? source });
    }
    await tx
      .update(unmappedClauses)
      .set({ resolution: input.resolution, resolutionNote: input.note ?? null, resolvedRuleId, resolvedAt: new Date() })
      .where(eq(unmappedClauses.id, clauseId));
    return { resolvedRuleId };
  });
}
