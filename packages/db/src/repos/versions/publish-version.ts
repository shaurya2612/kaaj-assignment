/**
 * Publishing a draft (D-010, D-031, D-038, D-050). Refused while any unmapped requirement is
 * unresolved. Rules the reviewer rejected are deleted, so the published policy holds only rules in
 * effect. The lender's previous published version is archived, and the per-field impact summary is
 * computed and stored with the new one. Questions added during review become active, and unused
 * ones are dropped (D-056). All in one transaction.
 */
import { lenderFieldImpact } from '@lender-match/core';
import { and, eq, isNull } from 'drizzle-orm';
import type { Database } from '../../client';
import { policyVersions, rules, unmappedClauses } from '../../schema';
import { requireDraft } from './draft-guard';
import { ConflictError } from './errors';
import { loadVersion, toPortablePolicy } from './load-version';
import { settleProvisionalFields } from './provisional-fields';

export function publishVersion(db: Database, versionId: string): Promise<{ lenderId: string; archivedVersionId: string | null }> {
  return db.transaction(async (tx) => {
    const draft = await requireDraft(tx, versionId);
    const open = await tx.$count(
      unmappedClauses,
      and(eq(unmappedClauses.policyVersionId, versionId), eq(unmappedClauses.category, 'unmapped'), isNull(unmappedClauses.resolution)),
    );
    if (open) throw new ConflictError('publish_blocked', `${open} unmapped requirement(s) must be resolved before publishing`);

    await tx.delete(rules).where(and(eq(rules.policyVersionId, versionId), eq(rules.reviewStatus, 'rejected')));
    await settleProvisionalFields(tx, versionId);
    const [previous] = await tx
      .update(policyVersions)
      .set({ status: 'archived', updatedAt: new Date() })
      .where(and(eq(policyVersions.lenderId, draft.lenderId), eq(policyVersions.status, 'published')))
      .returning({ id: policyVersions.id });

    const fieldImpact = lenderFieldImpact(toPortablePolicy(await loadVersion(tx, versionId)));
    await tx.update(policyVersions).set({ status: 'published', publishedAt: new Date(), fieldImpact, updatedAt: new Date() }).where(eq(policyVersions.id, versionId));
    return { lenderId: draft.lenderId, archivedVersionId: previous?.id ?? null };
  });
}
