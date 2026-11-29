/**
 * Saves a lender seed as the lender's next version, still a draft, in one transaction (D-063): its
 * programs, rules with their reviewer notes, and clauses with the decisions already made on them.
 * Seeded versions have no source document; the PDFs aren't committed (D-023).
 */
import { eq, max } from 'drizzle-orm';
import type { Database } from '../client';
import { clauseRows, programRows, ruleRows } from '../repos/policy-rows';
import { policyVersions, programs, rules, unmappedClauses } from '../schema';
import type { LenderSeed } from './lender-seed';

export const SEED_CHANGE_NOTE = 'Loaded from the reviewed seed data';

export function saveSeedVersion(db: Database, lenderId: string, seed: LenderSeed): Promise<string> {
  return db.transaction(async (tx) => {
    const [last] = await tx.select({ n: max(policyVersions.versionNo) }).from(policyVersions).where(eq(policyVersions.lenderId, lenderId));
    const [version] = await tx
      .insert(policyVersions)
      .values({ lenderId, versionNo: (last?.n ?? 0) + 1, changeNote: SEED_CHANGE_NOTE, coreChecklist: seed.policy.coreChecklist })
      .returning({ id: policyVersions.id });
    const versionId = version!.id;

    const saved = seed.policy.programs.length
      ? await tx.insert(programs).values(programRows(seed.policy, versionId)).returning({ id: programs.id, key: programs.key })
      : [];
    const notes = new Map(seed.reviewerSources.map((s) => [s.rule, s.note]));
    const ruleValues = ruleRows(seed.policy, versionId, new Map(saved.map((p) => [p.key, p.id]))).map((r, i) => ({ ...r, reviewerSource: notes.get(i) ?? null }));
    const ruleIds = ruleValues.length ? (await tx.insert(rules).values(ruleValues).returning({ id: rules.id, position: rules.position })) : [];
    const idAt = new Map(ruleIds.map((r) => [r.position, r.id]));

    const decided = new Map(seed.decisions.map((d) => [d.clause, d]));
    const clauseValues = clauseRows(seed.policy, versionId).map((c, i) => {
      const d = decided.get(i);
      return d ? { ...c, resolution: d.resolution, resolutionNote: d.note, resolvedRuleId: d.rule === null ? null : (idAt.get(d.rule) ?? null), resolvedAt: new Date() } : c;
    });
    if (clauseValues.length) await tx.insert(unmappedClauses).values(clauseValues);
    return versionId;
  });
}
