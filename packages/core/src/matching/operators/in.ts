import { matchTaxonomyCode, taxonomyIndexFor, taxonomyNodesFor } from '../taxonomy-match';
import type { OperatorContext, OperatorEvaluator, OperatorOutcome } from './types';

export function checkMembership(
  field: string,
  listed: readonly (string | number)[],
  ctx: OperatorContext,
): OperatorOutcome {
  const actual = ctx.features[field];
  const nodes = taxonomyNodesFor(field, ctx.catalog, ctx.taxonomy);
  if (nodes) {
    const match = matchTaxonomyCode(String(actual), listed.map(String), nodes, taxonomyIndexFor(field, ctx.catalog, ctx.taxonomyIndex));
    if (match === 'ambiguous') {
      return { outcome: 'unknown', actual, limit: listed, headroom: null, missingFields: [field], detail: 'ancestor_ambiguous' };
    }
    return { outcome: match === 'match' ? 'pass' : 'fail', actual, limit: listed, headroom: null };
  }
  return {
    outcome: listed.includes(actual as string | number) ? 'pass' : 'fail',
    actual,
    limit: listed,
    headroom: null,
  };
}

export const evalIn: OperatorEvaluator<'in'> = (rule, ctx) => checkMembership(rule.field, rule.value, ctx);
