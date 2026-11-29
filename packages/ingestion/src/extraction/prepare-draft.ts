/**
 * Turns the model's raw output into the draft a reviewer sees (D-043, D-047, D-049): the core policy
 * with its checklist, every code check's flags, uncovered text as clauses, and rules on unknown
 * fields parked as unmapped clauses. Pure and deterministic, so each workflow step can rebuild the
 * same draft from what is stored instead of passing it between steps.
 */
import type { Policy } from '@lender-match/core';
import type { ChecklistCatalog } from './checklist';
import { parkUnknownFields } from './checks/park-unknown-fields';
import { runChecks, type CheckContext } from './checks/run-checks';
import { toPolicy } from './to-policy';

export type DraftContext = CheckContext & { checklist: ChecklistCatalog };
export type PreparedDraft = { policy: Policy; issues: [] } | { policy: null; issues: string[] };

export function prepareDraft(rawOutput: unknown, ctx: DraftContext): PreparedDraft {
  const { policy, issues } = toPolicy(rawOutput, ctx.checklist);
  if (!policy) return { policy: null, issues };
  return { policy: parkUnknownFields(runChecks(policy, ctx), ctx.vocabulary), issues: [] };
}
