/** Plain-English criterion explanations and vocabulary builder (D-044, D-052). */
import type { FieldDefinition } from '../fields/field-definition';
import { fieldLabel, formatValue, joinList } from '../policy/render/format-value';
import { ruleParts } from '../policy/render/render-rule';
import type { FieldInfo, RenderVocabulary } from '../policy/render/vocabulary';
import type { Rule } from '../policy/rule';
import type { CriterionOutcome, TaxonomyCatalog } from './types';

export function buildVocabulary(
  catalog: readonly FieldDefinition[],
  taxonomy: TaxonomyCatalog,
): RenderVocabulary {
  const fields = new Map<string, FieldInfo>();
  const sourceOf = new Map<string, string | null>();
  const labelsBySource: Record<string, Map<string, string>> = {
    'taxonomy:industry': new Map(taxonomy.industries.map((i) => [i.code, i.label])),
    'taxonomy:equipment': new Map(taxonomy.equipmentTypes.map((e) => [e.code, e.label])),
  };
  for (const f of catalog) {
    fields.set(f.key, { label: f.label, inputType: f.inputType, unit: f.unit });
    sourceOf.set(f.key, f.optionsSource);
    if (f.optionsSource?.startsWith('enum:') && f.options?.length) {
      labelsBySource[f.optionsSource] = new Map(f.options.map((o) => [o.value, o.label]));
    }
  }
  return {
    field: (key) => fields.get(key),
    codeLabel: (fieldKey, code) => {
      const source = sourceOf.get(fieldKey);
      return source ? labelsBySource[source]?.get(code) : undefined;
    },
  };
}

export type ExplainInput = {
  actual?: unknown;
  limit?: unknown;
  missingFields?: string[];
  detail?: string;
};

function unknownSentence(rule: Rule, info: ExplainInput, vocab: RenderVocabulary): string {
  const missing = info.missingFields ?? [];
  if (info.detail === 'ancestor_ambiguous' && missing.length > 0) {
    const labels = joinList(missing.map((f) => fieldLabel(f, vocab)), 'and');
    return `${labels} needs to be more specific before this lender can decide.`;
  }
  if (info.detail === 'no_matching_row') {
    const label = rule.field ? fieldLabel(rule.field, vocab) : 'This criterion';
    return `${label} could not be checked against this lender's table for these equipment details.`;
  }
  const needed = missing.length
    ? joinList(missing.map((f) => fieldLabel(f, vocab)), 'and')
    : rule.field
      ? fieldLabel(rule.field, vocab)
      : 'more information';
  return `Needs ${needed} to check: ${ruleParts(rule, vocab).body}.`;
}

export function explainCriterion(
  rule: Rule,
  outcome: CriterionOutcome,
  info: ExplainInput,
  vocab: RenderVocabulary,
): string {
  const parts = ruleParts(rule, vocab);
  if (outcome === 'not_applicable') return `Not needed for this request: ${parts.body}.`;
  if (outcome === 'info') return rule.message ?? parts.body;
  if (outcome === 'unknown') return unknownSentence(rule, info, vocab);

  const verb = outcome === 'pass' ? 'met' : 'not met';
  if (info.detail === 'not_offered') {
    const label = rule.field ? fieldLabel(rule.field, vocab) : 'Option';
    return `${label} not offered for these equipment details.`;
  }
  if (rule.operator === 'expression' || info.actual === undefined) {
    const text = rule.message ?? parts.body;
    return `${outcome === 'pass' ? 'Met' : 'Not met'}: ${text}`;
  }

  const label = rule.field ? fieldLabel(rule.field, vocab) : '';
  const fmt = (val: unknown) => formatValue(val, rule.field, vocab);
  if (rule.operator === 'min') return `${label} ${verb}: minimum is ${fmt(info.limit)}, and yours is ${fmt(info.actual)}.`;
  if (rule.operator === 'max') return `${label} ${verb}: maximum is ${fmt(info.limit)}, and yours is ${fmt(info.actual)}.`;
  if (rule.operator === 'lookup') return `${label} ${verb}: maximum allowed is ${fmt(info.limit)}, and yours is ${fmt(info.actual)}.`;
  if (rule.operator === 'between') {
    const [lo, hi] = Array.isArray(info.limit) ? info.limit : [null, null];
    return `${label} ${verb}: must be between ${fmt(lo)} and ${fmt(hi)}, and yours is ${fmt(info.actual)}.`;
  }
  if (rule.operator === 'in') {
    const listed = Array.isArray(info.limit) ? joinList(info.limit.map(fmt), 'or') : fmt(info.limit);
    return `${label} ${verb}: must be ${listed}, and yours is ${fmt(info.actual)}.`;
  }
  if (rule.operator === 'not_in') {
    return outcome === 'fail'
      ? `${label} not met: ${fmt(info.actual)} is excluded by this lender.`
      : `${label} met: ${fmt(info.actual)} is allowed.`;
  }
  const expected = rule.operator === 'is_true' ? 'Yes' : 'No';
  return `${label} ${verb}: must be ${expected}, and yours is ${fmt(info.actual)}.`;
}
