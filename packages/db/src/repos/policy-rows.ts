/**
 * Maps a portable Policy onto table rows: programs keep their key, rules point at their program's row
 * id, and each rule and clause keeps its position so the review screen shows document order.
 */
import type { Policy } from '@lender-match/core';
import type { programs, rules, unmappedClauses } from '../schema';

type ProgramRow = typeof programs.$inferInsert;
type RuleRow = typeof rules.$inferInsert;
type ClauseRow = typeof unmappedClauses.$inferInsert;

export const programRows = (policy: Policy, policyVersionId: string): ProgramRow[] =>
  policy.programs.map((p) => ({
    policyVersionId,
    key: p.key,
    name: p.name,
    rank: p.rank,
    appliesWhen: p.appliesWhen,
    description: p.description,
    rateNote: p.rateNote,
    sourcePage: p.source?.page ?? null,
    sourceQuote: p.source?.quote ?? null,
  }));

/** `programIds` maps each program key to its saved row id. */
export function ruleRows(policy: Policy, policyVersionId: string, programIds: ReadonlyMap<string, string>): RuleRow[] {
  return policy.rules.map((r, position) => {
    const programId = r.program === null ? null : programIds.get(r.program);
    if (programId === undefined) throw new Error(`rule ${position} points at unknown program "${r.program}"`);
    return {
      policyVersionId,
      programId,
      position,
      field: r.field,
      operator: r.operator,
      value: r.value,
      appliesWhen: r.appliesWhen,
      whenMissing: r.whenMissing,
      severity: r.severity,
      message: r.message,
      sourcePage: r.source?.page ?? null,
      sourceQuote: r.source?.quote ?? null,
      reviewStatus: r.reviewStatus,
      flags: r.flags,
      confidence: r.confidence,
      terms: r.terms,
    };
  });
}

export const clauseRows = (policy: Policy, policyVersionId: string): ClauseRow[] =>
  policy.unmapped.map((c, position) => ({
    policyVersionId,
    position,
    sourcePage: c.source.page,
    sourceQuote: c.source.quote,
    reason: c.reason,
    category: c.category,
    kind: c.kind,
    term: c.term,
    candidatesConsidered: c.candidatesConsidered,
    fairLendingConcern: c.fairLendingConcern,
  }));
