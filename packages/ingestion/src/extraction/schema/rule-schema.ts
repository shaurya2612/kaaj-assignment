/** The strict schema for one extracted rule: one option per operator (D-026, D-040, D-043). */
import { OPERATORS, SEVERITIES, type Operator } from '@lender-match/core';
import { arr, int, nullable, num, obj, oneOfStrings, ref, str, type JsonSchema } from './json-schema';

export const source = () => obj({ page: int(), quote: str() }, 'Page number and the shortest exact quote from that page');
const logicOrNull = () => nullable(ref('logic'));
const codesOrNumbers = () => arr({ anyOf: [str(), num()] });
const lookupValue = () =>
  obj({
    dims: arr(str()),
    rows: arr(obj({ when: arr({ anyOf: [obj({ eq: { anyOf: [str(), num(), { type: 'boolean' }] } }), obj({ between: arr(nullable(num())) })] }), max: nullable(num()) })),
  });

const VALUE: Record<Operator, JsonSchema> = {
  min: num(),
  max: num(),
  between: arr(num()),
  in: codesOrNumbers(),
  not_in: codesOrNumbers(),
  is_true: { type: 'null' },
  is_false: { type: 'null' },
  lookup: lookupValue(),
  expression: ref('logic'),
  require_docs: obj({ documents: arr(str()) }),
  rate_adjustment: obj({ minPct: num(), maxPct: num() }),
  manual: { type: 'null' },
};

/** Checks read one field; manual rules may name one; expressions, documents and pricing don't. */
const FIELD: Partial<Record<Operator, JsonSchema>> = { manual: nullable(str()) };
const NO_FIELD: Operator[] = ['expression', 'require_docs', 'rate_adjustment'];
/** Operators whose value is always empty: the property is left out, and defaults fill it in. */
const NO_VALUE: Operator[] = ['is_true', 'is_false', 'manual'];
/** Operators that need a hand-written message. */
const MESSAGE: Operator[] = ['expression', 'require_docs', 'rate_adjustment', 'manual'];

const SEVERITY: Partial<Record<Operator, string>> = { require_docs: 'doc_requirement', rate_adjustment: 'pricing', manual: 'manual_check' };
const CHECK_SEVERITIES = SEVERITIES.filter((s) => s === 'hard' || s === 'soft');

const term = () => obj({ term: str(), codes: arr(str()), confidence: int() });

/**
 * One option per operator, asking only for what that operator uses (D-045): strict mode makes the
 * model write every listed property, so properties that are always empty are left out entirely.
 */
export function ruleDef(): JsonSchema {
  return {
    anyOf: OPERATORS.map((op) =>
      obj({
        program: nullable(str()),
        operator: oneOfStrings([op]),
        ...(NO_FIELD.includes(op) ? {} : { field: FIELD[op] ?? str() }),
        ...(NO_VALUE.includes(op) ? {} : { value: VALUE[op] }),
        ...(op === 'in' || op === 'not_in' ? { terms: arr(term()) } : {}),
        appliesWhen: logicOrNull(),
        severity: oneOfStrings(SEVERITY[op] ? [SEVERITY[op]!] : CHECK_SEVERITIES),
        ...(MESSAGE.includes(op) ? { message: str() } : {}),
        source: source(),
        confidence: int(),
        modelNotes: arr(str()),
      }),
    ),
  };
}
