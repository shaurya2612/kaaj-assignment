/**
 * A rule as one plain-English phrase (D-044): what the rule actually does, built from the stored rule.
 * Used to verify extractions, on the review screen, and later in match explanations. Never stored.
 */
import type { Severity } from '../../enums';
import type { LookupTable } from '../lookup-table';
import type { Rule } from '../rule';
import { fieldLabel, formatNumber, formatValue, joinList } from './format-value';
import { renderCondition } from './render-condition';
import type { RenderVocabulary } from './vocabulary';

const LEAD: Record<Severity, string> = {
  hard: 'Required',
  soft: 'Preferred',
  doc_requirement: 'Documents',
  pricing: 'Pricing',
  manual_check: 'Underwriter review',
};

function lookupBody(field: string, table: LookupTable, vocab: RenderVocabulary): string {
  const range = (m: LookupTable['rows'][number]['when'][number], dim: string) => {
    if ('eq' in m) return `${fieldLabel(dim, vocab)} ${formatValue(m.eq, dim, vocab)}`;
    const [lo, hi] = m.between;
    if (lo !== null && hi !== null) return `${fieldLabel(dim, vocab)} ${formatNumber(lo, undefined)}–${formatValue(hi, dim, vocab)}`;
    return `${fieldLabel(dim, vocab)} ${lo !== null ? `${formatValue(lo, dim, vocab)} or more` : `up to ${formatValue(hi, dim, vocab)}`}`;
  };
  const rows = table.rows.map((row) => {
    const when = joinList(row.when.map((m, i) => range(m, table.dims[i]!)), 'and');
    return row.max === null ? `not offered for ${when}` : `at most ${formatValue(row.max, field, vocab)} for ${when}`;
  });
  return `${fieldLabel(field, vocab)}: ${rows.join('; ')}`;
}

function body(rule: Rule, vocab: RenderVocabulary): string {
  const f = rule.field;
  const label = f ? fieldLabel(f, vocab) : '';
  const v = (x: unknown) => formatValue(x, f, vocab);
  switch (rule.operator) {
    case 'min':
      return `${label} at least ${v(rule.value)}`;
    case 'max':
      return `${label} at most ${v(rule.value)}`;
    case 'between':
      return `${label} between ${v(rule.value[0])} and ${v(rule.value[1])}`;
    case 'in':
      return `${label} is ${joinList(rule.value.map(v), 'or')}`;
    case 'not_in':
      return `${label} is not ${joinList(rule.value.map(v), 'or')}`;
    case 'is_true':
      return `${label} must be Yes`;
    case 'is_false':
      return `${label} must be No`;
    case 'lookup':
      return lookupBody(f!, rule.value, vocab);
    case 'expression':
      return rule.message ?? renderCondition(rule.value, vocab);
    case 'require_docs':
      return rule.value.documents.join('; ');
    case 'rate_adjustment': {
      const { minPct, maxPct } = rule.value;
      return minPct === maxPct ? `rate +${minPct}%` : `rate +${minPct}% to +${maxPct}%`;
    }
    case 'manual':
      return rule.message ?? (f ? `review ${label}` : 'review this deal');
  }
}

/** "Gold — Required: Guarantor credit score at least 720, when PayNet MasterScore is provided". */
export function renderRule(rule: Rule, vocab: RenderVocabulary, programName?: string | null): string {
  const when = rule.appliesWhen === null ? '' : `, when ${renderCondition(rule.appliesWhen, vocab)}`;
  return `${programName ? `${programName} — ` : ''}${LEAD[rule.severity]}: ${body(rule, vocab)}${when}`;
}
