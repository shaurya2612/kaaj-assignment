/** Selects the best confirmed program, any better pending program, and info notes (D-078). */
import { fieldLabel, joinList } from '../policy/render/format-value';
import type { RenderVocabulary } from '../policy/render/vocabulary';
import type { Policy } from '../policy/policy';
import type { OperatorContext } from './operators';
import { evaluateCandidates, type CandidateProgram } from './program-candidates';
import type { CriterionResult, InfoNote, MatchStatus, PendingProgram, ProgramRef } from './types';

export type ProgramSelection = {
  status: MatchStatus;
  eligible: boolean;
  summary: string;
  bestConfirmed: ProgramRef | null;
  pendingBetter: PendingProgram | null;
  fitScore: number;
  provisional: boolean;
  criteria: CriterionResult[];
  missingFields: string[];
  alsoAsks: InfoNote[];
};

const toRef = (c: CandidateProgram): ProgramRef => ({ key: c.program.key, name: c.program.name, rank: c.program.rank, rateNote: c.program.rateNote });
const byBest = (a: CandidateProgram, b: CandidateProgram) =>
  a.program.rank - b.program.rank || b.fitScore - a.fitScore || a.program.key.localeCompare(b.program.key);

function collectInfo(criteria: readonly CriterionResult[]): InfoNote[] {
  const seen = new Set<string>();
  return criteria.flatMap((c) => {
    if (c.outcome !== 'info' || (c.severity !== 'doc_requirement' && c.severity !== 'pricing' && c.severity !== 'manual_check')) return [];
    const key = `${c.severity}:${c.message}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ kind: c.severity, message: c.message, source: c.source }];
  });
}

function selection(
  status: MatchStatus,
  summary: string,
  criteria: CriterionResult[],
  extra: Partial<Pick<ProgramSelection, 'bestConfirmed' | 'pendingBetter' | 'fitScore' | 'provisional' | 'missingFields'>>,
): ProgramSelection {
  return {
    status,
    eligible: status === 'eligible',
    summary,
    bestConfirmed: extra.bestConfirmed ?? null,
    pendingBetter: extra.pendingBetter ?? null,
    fitScore: extra.fitScore ?? 0,
    provisional: extra.provisional ?? false,
    criteria,
    missingFields: extra.missingFields ?? [],
    alsoAsks: collectInfo(criteria),
  };
}

export function selectPrograms(policy: Policy, ctx: OperatorContext, vocab: RenderVocabulary): ProgramSelection {
  const { lenderWide, candidates } = evaluateCandidates(policy, ctx, vocab);
  const confirmed = candidates.filter((c) => c.state === 'confirmed').sort(byBest);
  const pending = candidates.filter((c) => c.state === 'pending').sort(byBest);
  const out = candidates.filter((c) => c.state === 'out').sort(
    (a, b) => a.hardFails.length - b.hardFails.length || byBest(a, b),
  );

  if (confirmed[0]) {
    const best = confirmed[0];
    const better = pending.find((p) => p.program.rank < best.program.rank) ?? null;
    const missing = better ? better.missingFields : [];
    const labels = joinList(missing.map((f) => fieldLabel(f, vocab)), 'and');
    const summary = better
      ? `Eligible for ${best.program.name} (${better.program.name} if you confirm ${labels || 'more details'}).`
      : `Eligible for ${best.program.name}.`;
    return selection('eligible', summary, best.criteria, {
      bestConfirmed: toRef(best),
      pendingBetter: better ? { ...toRef(better), missingFields: better.missingFields } : null,
      fitScore: best.fitScore,
      missingFields: missing,
    });
  }

  if (pending[0]) {
    const top = pending[0];
    const n = top.missingFields.length;
    const summary = n
      ? `We need ${n} more ${n === 1 ? 'answer' : 'answers'} (${top.program.name} pending).`
      : `Needs more details for ${top.program.name}.`;
    return selection('needs_info', summary, top.criteria, {
      pendingBetter: { ...toRef(top), missingFields: top.missingFields },
      fitScore: top.fitScore,
      provisional: true,
      missingFields: top.missingFields,
    });
  }

  const closest = out[0];
  const criteria = closest?.criteria ?? lenderWide;
  const fails = closest?.hardFails ?? lenderWide.filter((c) => c.severity === 'hard' && c.outcome === 'fail');
  const summary =
    fails.length === 1
      ? fails[0]!.message
      : fails.length > 1
        ? `Not eligible (${fails.length} requirements not met).`
        : 'No programs apply to this deal.';
  return selection('ineligible', summary, criteria, {});
}
