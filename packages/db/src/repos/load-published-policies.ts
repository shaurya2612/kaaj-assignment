/** Loads every published lender policy (or a scoped subset) in at most three queries (D-010, D-056). */
import { Program, Rule, UnmappedClause, type LenderFieldImpact, type Policy } from '@lender-match/core';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { Database } from '../client';
import { lenders, policyVersions, programs, rules } from '../schema';

export type PublishedPolicyRecord = {
  lenderId: string;
  lenderName: string;
  lenderSlug: string;
  policyVersionId: string;
  publishedAt: Date | null;
  fieldImpact: LenderFieldImpact | null;
  policy: Policy;
};

type Db = Pick<Database, 'select'>;
const src = (page: number | null, quote: string | null) => (page !== null && quote !== null ? { page, quote } : null);

export async function loadPublishedPolicies(db: Db, lenderIds?: readonly string[]): Promise<PublishedPolicyRecord[]> {
  if (lenderIds && !lenderIds.length) return [];
  const filter = lenderIds?.length
    ? and(eq(policyVersions.status, 'published'), inArray(policyVersions.lenderId, [...lenderIds]))
    : eq(policyVersions.status, 'published');

  const versions = await db
    .select({
      policyVersionId: policyVersions.id,
      lenderId: lenders.id,
      lenderName: lenders.name,
      lenderSlug: lenders.slug,
      publishedAt: policyVersions.publishedAt,
      fieldImpact: policyVersions.fieldImpact,
      coreChecklist: policyVersions.coreChecklist,
      unmapped: sql<unknown[]>`COALESCE((
        SELECT json_agg(json_build_object(
          'source', json_build_object('page', uc.source_page, 'quote', uc.source_quote),
          'reason', uc.reason,
          'category', uc.category,
          'kind', uc.kind,
          'term', uc.term,
          'candidatesConsidered', uc.candidates_considered,
          'fairLendingConcern', uc.fair_lending_concern
        ) ORDER BY uc.position)
        FROM unmapped_clauses uc
        WHERE uc.policy_version_id = ${policyVersions.id}
          AND uc.category = 'unmapped'
          AND uc.resolution IS NULL
      ), '[]'::json)`,
    })
    .from(policyVersions)
    .innerJoin(lenders, eq(lenders.id, policyVersions.lenderId))
    .where(filter)
    .orderBy(asc(lenders.name));
  if (!versions.length) return [];

  const versionIds = versions.map((v) => v.policyVersionId);
  const [programRows, ruleRows] = await Promise.all([
    db.select().from(programs).where(inArray(programs.policyVersionId, versionIds)).orderBy(asc(programs.rank), asc(programs.key)),
    db.select().from(rules).where(inArray(rules.policyVersionId, versionIds)).orderBy(asc(rules.position)),
  ]);

  const programsByVersion = new Map<string, typeof programRows>();
  for (const p of programRows) programsByVersion.set(p.policyVersionId, [...(programsByVersion.get(p.policyVersionId) ?? []), p]);
  const rulesByVersion = new Map<string, typeof ruleRows>();
  for (const r of ruleRows) rulesByVersion.set(r.policyVersionId, [...(rulesByVersion.get(r.policyVersionId) ?? []), r]);

  return versions.map((v) => {
    const progs = programsByVersion.get(v.policyVersionId) ?? [];
    const keyOf = new Map(progs.map((p) => [p.id, p.key]));
    const policy: Policy = {
      lender: { slug: v.lenderSlug, name: v.lenderName },
      programs: progs.map((p) => Program.parse({ ...p, source: src(p.sourcePage, p.sourceQuote) })),
      rules: (rulesByVersion.get(v.policyVersionId) ?? []).map((r) =>
        Rule.parse({ ...r, program: r.programId ? keyOf.get(r.programId)! : null, source: src(r.sourcePage, r.sourceQuote) }),
      ),
      unmapped: (Array.isArray(v.unmapped) ? v.unmapped : []).map((c) => UnmappedClause.parse(c)),
      coreChecklist: v.coreChecklist ?? [],
    };
    return {
      lenderId: v.lenderId,
      lenderName: v.lenderName,
      lenderSlug: v.lenderSlug,
      policyVersionId: v.policyVersionId,
      publishedAt: v.publishedAt,
      fieldImpact: v.fieldImpact,
      policy,
    };
  });
}
