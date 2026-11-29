/** The operator reference given to the model: what each operator checks and its value shape. */
import { OPERATORS, type Operator } from '@lender-match/core';

const DESCRIPTIONS: Record<Operator, string> = {
  min: 'field ≥ value. value: number',
  max: 'field ≤ value. value: number',
  between: 'value[0] ≤ field ≤ value[1]. value: [low, high]',
  in: 'field is one of value. value: list of codes, states or numbers',
  not_in: 'field is none of value. value: list of codes, states or numbers',
  is_true: 'field is true. value: null',
  is_false: 'field is false. value: null',
  lookup: 'field ≤ the max of the first row whose conditions hold. value: {dims: [field keys], rows: [{when: [{eq} or {between: [low|null, high|null]}] one per dim, max: number|null}]}',
  expression: 'a JSONLogic check for logic no other operator can express. field: null. value: JSONLogic. Needs a message',
  require_docs: 'documents required when appliesWhen holds; never a rejection. field: null. value: {documents: [...]}. severity doc_requirement',
  rate_adjustment: 'percentage points added to the rate when appliesWhen holds. field: null. value: {minPct, maxPct}. severity pricing',
  manual: 'shown to an underwriter, never evaluated. field: optional. value: null. Needs a message. severity manual_check',
};

export function operatorReference(): string {
  return OPERATORS.map((op) => `- \`${op}\`: ${DESCRIPTIONS[op]}`).join('\n');
}
