/**
 * Reads a saved version back in the portable policy shape (D-009), with each program, rule and clause
 * keeping its row id so the review screen can edit it. `toPortablePolicy` drops the ids again, for the
 * diff and impact code in core.
 */
import { Program, Rule, UnmappedClause, type Policy } from '@lender-match/core';
import { asc, eq } from 'drizzle-orm';
import type { Database } from '../../client';
import { lenders, policyVersions, programs, rules, unmappedClauses } from '../../schema';
import { NotFoundError } from './errors';

type Db = Pick<Database, 'select'>;
type VersionRow = typeof policyVersions.$inferSelect;
type ClauseRow = typeof unmappedClauses.$inferSelect;

export type VersionView = Omit<VersionRow, 'coreChecklist'> & {
  lender: { id: string; slug: string; name: string };
  programs: (Program & { id: string })[];
  /** `original` is the rule as read from the policy, once a reviewer has changed it (D-054). */
  rules: (Rule & { id: string; original: Rule | null; reviewerSource: string | null })[];
  unmapped: (UnmappedClause & Pick<ClauseRow, 'id' | 'resolution' | 'resolutionNote' | 'resolvedRuleId' | 'resolvedAt'>)[];
  coreChecklist: NonNullable<VersionRow['coreChecklist']>;
};

const source = (page: number | null, quote: string | null) => (page !== null && quote !== null ? { page, quote } : null);

export async function loadVersion(db: Db, id: string): Promise<VersionView> {
  const [row] = await db.select().from(policyVersions).where(eq(policyVersions.id, id));
  if (!row) throw new NotFoundError('version', id);
  const [[lender], programRows, ruleRows, clauseRows] = await Promise.all([
    db.select({ id: lenders.id, slug: lenders.slug, name: lenders.name }).from(lenders).where(eq(lenders.id, row.lenderId)),
    db.select().from(programs).where(eq(programs.policyVersionId, id)).orderBy(asc(programs.rank), asc(programs.key)),
    db.select().from(rules).where(eq(rules.policyVersionId, id)).orderBy(asc(rules.position)),
    db.select().from(unmappedClauses).where(eq(unmappedClauses.policyVersionId, id)).orderBy(asc(unmappedClauses.position)),
  ]);
  const keyOf = new Map(programRows.map((p) => [p.id, p.key]));
  return {
    ...row,
    lender: lender!,
    coreChecklist: row.coreChecklist ?? [],
    programs: programRows.map((p) => ({ id: p.id, ...Program.parse({ ...p, source: source(p.sourcePage, p.sourceQuote) }) })),
    rules: ruleRows.map((r) => ({
      id: r.id,
      ...Rule.parse({ ...r, program: r.programId ? keyOf.get(r.programId)! : null, source: source(r.sourcePage, r.sourceQuote) }),
      original: r.originalRule ?? null,
      reviewerSource: r.reviewerSource ?? null,
    })),
    unmapped: clauseRows.map((c) => ({
      ...UnmappedClause.parse({ ...c, source: { page: c.sourcePage, quote: c.sourceQuote } }),
      id: c.id,
      resolution: c.resolution,
      resolutionNote: c.resolutionNote,
      resolvedRuleId: c.resolvedRuleId,
      resolvedAt: c.resolvedAt,
    })),
  };
}

const withoutId = <T extends { id: string }>({ id: _id, ...rest }: T) => rest;

export function toPortablePolicy(view: VersionView): Policy {
  return {
    lender: { slug: view.lender.slug, name: view.lender.name },
    programs: view.programs.map(withoutId),
    rules: view.rules.map(({ id: _id, original: _o, reviewerSource: _s, ...r }) => r) as Rule[],
    unmapped: view.unmapped.map(({ id: _i, resolution: _r, resolutionNote: _n, resolvedRuleId: _d, resolvedAt: _a, ...c }) => c),
    coreChecklist: view.coreChecklist,
  };
}
