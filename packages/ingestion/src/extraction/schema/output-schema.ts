/** The strict output schema for one extraction (D-043), sent as the Responses API text format. */
import { NOT_REQUIREMENT_KINDS, UNMAPPED_KINDS } from '@lender-match/core';
import { arr, int, nullable, obj, oneOfStrings, ref, str, type JsonSchema } from './json-schema';
import { jsonLogicDef } from './jsonlogic-schema';
import { ruleDef, source } from './rule-schema';

export const OUTPUT_SCHEMA_NAME = 'lender_policy_extraction';

export function extractionOutputSchema(): JsonSchema {
  const schema = obj({
    lender: obj({ name: str() }),
    programs: arr(
      obj({ key: str(), name: str(), rank: int(), appliesWhen: nullable(ref('logic')), description: nullable(str()), rateNote: nullable(str()), source: source() }),
    ),
    rules: arr(ref('rule')),
    unmapped: arr(
      obj({
        source: source(),
        kind: oneOfStrings(UNMAPPED_KINDS),
        term: nullable(str()),
        reason: str(),
        candidatesConsidered: arr(str()),
        fairLendingConcern: nullable(str()),
      }),
    ),
    notRequirements: arr(obj({ source: source(), kind: oneOfStrings(NOT_REQUIREMENT_KINDS), note: str() })),
    // Only the core fields the document addresses but that don't fit cleanly; code fills in the rest (D-045).
    ambiguousCoreFields: arr(obj({ field: str(), note: str() })),
  });
  return { ...schema, $defs: { logic: jsonLogicDef(), rule: ruleDef() } };
}
