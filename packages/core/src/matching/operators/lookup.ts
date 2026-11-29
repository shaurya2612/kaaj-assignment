import { matchTaxonomyCode, taxonomyIndexFor, taxonomyNodesFor } from '../taxonomy-match';
import type { LookupTable } from '../../policy/lookup-table';
import { maxHeadroom } from './headroom';
import { missingOutcome } from './missing';
import type { OperatorContext, OperatorEvaluator } from './types';

function matcherHolds(
  matcher: LookupTable['rows'][number]['when'][number],
  dim: string,
  val: unknown,
  ctx: OperatorContext,
): boolean {
  if ('eq' in matcher) {
    const nodes = typeof matcher.eq === 'string' ? taxonomyNodesFor(dim, ctx.catalog, ctx.taxonomy) : null;
    if (nodes) return matchTaxonomyCode(String(val), [String(matcher.eq)], nodes, taxonomyIndexFor(dim, ctx.catalog, ctx.taxonomyIndex)) === 'match';
    return val === matcher.eq;
  }
  const [lo, hi] = matcher.between;
  return typeof val === 'number' && Number.isFinite(val) && (lo === null || val >= lo) && (hi === null || val <= hi);
}

function ambiguousLookupDims(table: LookupTable, ctx: OperatorContext): string[] {
  const out: string[] = [];
  table.dims.forEach((dim, i) => {
    const nodes = taxonomyNodesFor(dim, ctx.catalog, ctx.taxonomy);
    if (!nodes) return;
    const codes = table.rows
      .map((r) => r.when[i]!)
      .filter((m): m is { eq: string } => 'eq' in m && typeof m.eq === 'string')
      .map((m) => m.eq);
    if (codes.length && matchTaxonomyCode(String(ctx.features[dim]), codes, nodes, taxonomyIndexFor(dim, ctx.catalog, ctx.taxonomyIndex)) === 'ambiguous') out.push(dim);
  });
  return [...new Set(out)];
}

export const evalLookup: OperatorEvaluator<'lookup'> = (rule, ctx) => {
  const missingDims = rule.value.dims.filter((d) => ctx.features[d] == null || ctx.features[d] === '');
  if (missingDims.length > 0) {
    const missing = [...new Set([...missingDims, ...(ctx.features[rule.field] == null ? [rule.field] : [])])];
    return missingOutcome(rule.whenMissing, missing, 'missing_dims');
  }

  const row = rule.value.rows.find((r) =>
    r.when.every((m, i) => matcherHolds(m, rule.value.dims[i]!, ctx.features[rule.value.dims[i]!], ctx)),
  );
  if (!row) {
    const ambiguous = ambiguousLookupDims(rule.value, ctx);
    return ambiguous.length
      ? { outcome: 'unknown', actual: ctx.features[rule.field], headroom: null, missingFields: ambiguous, detail: 'ancestor_ambiguous' }
      : { outcome: 'unknown', actual: ctx.features[rule.field], headroom: null, missingFields: [], detail: 'no_matching_row' };
  }
  if (row.max === null) {
    return { outcome: 'fail', actual: ctx.features[rule.field], limit: null, headroom: null, detail: 'not_offered' };
  }

  const actual = ctx.features[rule.field];
  if (actual == null || actual === '') return { ...missingOutcome(rule.whenMissing, [rule.field]), limit: row.max };
  if (typeof actual !== 'number' || !Number.isFinite(actual)) {
    return { outcome: 'fail', actual, limit: row.max, headroom: null };
  }
  const passed = actual <= row.max;
  return {
    outcome: passed ? 'pass' : 'fail',
    actual,
    limit: row.max,
    headroom: passed ? maxHeadroom(actual, row.max, rule.field, ctx.catalog.get(rule.field)) : null,
  };
};
