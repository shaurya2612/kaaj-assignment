/**
 * A rule as one plain sentence, for reading a whole policy before it's published (D-092):
 * "Guarantor credit score must be at least 700." · "Past bankruptcy: not allowed." ·
 * "Term: the most allowed, by Equipment type and Model year." (its table is shown under it). Never stored.
 */
import type { LookupTable } from '../lookup-table';
import type { Rule } from '../rule';
import { fieldLabel, formatValue, joinList } from './format-value';
import { renderCondition } from './render-condition';
import type { RenderVocabulary } from './vocabulary';

const capitalised = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);
const sentence = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`);

/** A table rule's lead-in; the table itself is shown under it (D-093). */
const lookupSentence = (field: string, table: LookupTable, vocab: RenderVocabulary) =>
  `${fieldLabel(field, vocab)}: the most allowed, by ${joinList(table.dims.map((d) => fieldLabel(d, vocab)), 'and')}`;

/** A required or preferred check, with "must" or "should". */
function checkSentence(rule: Rule, modal: 'must' | 'should', vocab: RenderVocabulary): string {
  const f = rule.field ?? '';
  const label = fieldLabel(f, vocab);
  const v = (x: unknown) => formatValue(x, f, vocab);
  const yesNo = modal === 'must' ? { yes: 'required', no: 'not allowed' } : { yes: 'preferred', no: 'preferred not to have' };
  switch (rule.operator) {
    case 'min':
      return `${label} ${modal} be at least ${v(rule.value)}`;
    case 'max':
      return `${label} ${modal} be at most ${v(rule.value)}`;
    case 'between':
      return `${label} ${modal} be between ${v(rule.value[0])} and ${v(rule.value[1])}`;
    case 'in':
      return `${label} ${modal} be ${joinList(rule.value.map(v), 'or')}`;
    case 'not_in':
      return `${label} ${modal === 'must' ? "can't" : "shouldn't"} be ${joinList(rule.value.map(v), 'or')}`;
    case 'is_true':
      return `${label}: ${yesNo.yes}`;
    case 'is_false':
      return `${label}: ${yesNo.no}`;
    case 'lookup':
      return lookupSentence(f, rule.value, vocab);
    case 'expression':
      return rule.message;
    default:
      return otherSentence(rule, vocab);
  }
}

/** Documents, pricing and underwriter checks: what the lender will also ask for. */
function otherSentence(rule: Rule, vocab: RenderVocabulary): string {
  switch (rule.operator) {
    case 'require_docs':
      return `Documents: ${rule.value.documents.join('; ')}`;
    case 'rate_adjustment': {
      const { minPct, maxPct } = rule.value;
      return `The rate goes up by ${minPct === maxPct ? `${minPct}%` : `${minPct}% to ${maxPct}%`} (${rule.message.replace(/[.]$/, '')})`;
    }
    case 'manual':
      return `An underwriter reviews this: ${rule.message}`;
    default:
      return checkSentence(rule, 'must', vocab);
  }
}

export function ruleSentence(rule: Rule, vocab: RenderVocabulary): string {
  const text =
    rule.severity === 'hard' ? checkSentence(rule, 'must', vocab) : rule.severity === 'soft' ? checkSentence(rule, 'should', vocab) : otherSentence(rule, vocab);
  const when = rule.appliesWhen === null ? '' : `, when ${renderCondition(rule.appliesWhen, vocab)}`;
  return sentence(capitalised(`${text.replace(/[.]$/, '')}${when}`));
}
