/** Evaluates one policy rule against an application's features (D-014, D-016, D-025, D-026). */
import type { RenderVocabulary } from '../policy/render/vocabulary';
import type { Rule } from '../policy/rule';
import { evaluateCondition } from './condition';
import { explainCriterion } from './explain';
import { inPlayStatus } from './in-play';
import { evaluateOperator, missingOutcome, type OperatorContext } from './operators';
import type { CriterionOutcome, CriterionResult } from './types';

const INFO_SEVERITIES = new Set(['doc_requirement', 'pricing', 'manual_check']);

function resultOf(
  rule: Rule,
  outcome: CriterionOutcome,
  info: { actual?: unknown; limit?: unknown; headroom?: number | null; missingFields?: string[]; detail?: string },
  vocab: RenderVocabulary,
): CriterionResult {
  return {
    program: rule.program,
    field: rule.field,
    operator: rule.operator,
    severity: rule.severity,
    outcome,
    message: explainCriterion(rule, outcome, info, vocab),
    actual: info.actual,
    limit: info.limit,
    headroom: info.headroom ?? null,
    missingFields: info.missingFields ?? [],
    source: rule.source,
  };
}

export function evaluateRule(rule: Rule, ctx: OperatorContext, vocab: RenderVocabulary): CriterionResult {
  const isInfo = INFO_SEVERITIES.has(rule.severity);

  if (rule.appliesWhen !== null) {
    const cond = evaluateCondition(rule.appliesWhen, ctx.features, ctx.taxonomy, ctx.catalog, ctx);
    if (cond.status === 'missing') {
      return resultOf(rule, isInfo ? 'not_applicable' : 'unknown', { missingFields: isInfo ? [] : cond.fields }, vocab);
    }
    if (!cond.value) return resultOf(rule, 'not_applicable', {}, vocab);
  }

  if (rule.field !== null) {
    const def = ctx.catalog.get(rule.field);
    if (def) {
      const play = inPlayStatus(def, ctx.features, ctx.taxonomy, ctx.catalog, ctx);
      if (play.state === 'not_in_play') return resultOf(rule, 'not_applicable', {}, vocab);
      if (play.state === 'unknown') {
        return resultOf(rule, isInfo ? 'not_applicable' : 'unknown', { missingFields: isInfo ? [] : play.missingFields }, vocab);
      }
    }
  }

  if (isInfo || rule.operator === 'require_docs' || rule.operator === 'rate_adjustment' || rule.operator === 'manual') {
    return resultOf(rule, 'info', {}, vocab);
  }

  if (rule.field !== null && rule.operator !== 'lookup') {
    const val = ctx.features[rule.field];
    if (val === undefined || val === null || val === '') {
      const missing = missingOutcome(rule.whenMissing, [rule.field]);
      return resultOf(rule, missing.outcome, missing, vocab);
    }
  }

  const evaluated = evaluateOperator(rule, ctx);
  return resultOf(rule, evaluated.outcome, evaluated, vocab);
}
