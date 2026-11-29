/** Evaluates each candidate program in a policy by combining lender-wide and program rules (D-020). */
import { evaluateCondition } from './condition';
import { evaluateRule } from './evaluate-rule';
import { computeFitScore } from './fit-score';
import { askedSourcesFor } from './asked-sources';
import type { OperatorContext } from './operators';
import type { Policy, Program } from '../policy/policy';
import type { RenderVocabulary } from '../policy/render/vocabulary';
import type { CriterionResult } from './types';

export type CandidateProgram = {
  program: Program;
  state: 'confirmed' | 'pending' | 'out';
  criteria: CriterionResult[];
  hardFails: CriterionResult[];
  conditionMissing: string[];
  missingFields: string[];
  fitScore: number;
};

const IMPLICIT_PROGRAM: Program = {
  key: 'default',
  name: 'Standard',
  rank: 1,
  appliesWhen: null,
  description: null,
  rateNote: null,
  source: null,
};

function resolveMissing(fields: readonly string[], ctx: OperatorContext): string[] {
  return [...new Set(fields.flatMap((f) => askedSourcesFor(f, ctx.catalog, ctx.features)))];
}

export function distinctPolicyRanks(policy: Policy): number[] {
  if (policy.programs.length === 0) return [1];
  return [...new Set(policy.programs.map((p) => p.rank))].sort((a, b) => a - b);
}

export function evaluateCandidates(
  policy: Policy,
  ctx: OperatorContext,
  vocab: RenderVocabulary,
): { lenderWide: CriterionResult[]; candidates: CandidateProgram[]; distinctRanks: number[] } {
  const activeRules = policy.rules.filter((r) => r.reviewStatus !== 'rejected');
  const lenderWide = activeRules.filter((r) => r.program === null).map((r) => evaluateRule(r, ctx, vocab));
  const programs = policy.programs.length
    ? [...policy.programs].sort((a, b) => a.rank - b.rank || a.key.localeCompare(b.key))
    : [IMPLICIT_PROGRAM];
  const distinctRanks = distinctPolicyRanks(policy);
  const candidates: CandidateProgram[] = [];

  for (const program of programs) {
    let conditionMissing: string[] = [];
    if (program.appliesWhen !== null) {
      const cond = evaluateCondition(program.appliesWhen, ctx.features, ctx.taxonomy, ctx.catalog, ctx);
      if (cond.status === 'ok' && !cond.value) continue;
      if (cond.status === 'missing') conditionMissing = resolveMissing(cond.fields, ctx);
    }

    const own = conditionMissing.length
      ? []
      : activeRules.filter((r) => r.program === program.key).map((r) => evaluateRule(r, ctx, vocab));
    const criteria = [...lenderWide, ...own];
    const hardFails = criteria.filter((c) => c.severity === 'hard' && c.outcome === 'fail');
    const hardUnknowns = criteria.filter((c) => c.severity === 'hard' && c.outcome === 'unknown');
    const missingFields = resolveMissing(
      [...conditionMissing, ...hardUnknowns.flatMap((c) => c.missingFields)],
      ctx,
    );

    const state: CandidateProgram['state'] =
      hardFails.length > 0 ? 'out' : conditionMissing.length > 0 || hardUnknowns.length > 0 ? 'pending' : 'confirmed';
    const fitScore = state === 'out' ? 0 : computeFitScore({ criteria, rank: program.rank, distinctRanks });
    candidates.push({ program, state, criteria, hardFails, conditionMissing, missingFields, fitScore });
  }

  return { lenderWide, candidates, distinctRanks };
}
