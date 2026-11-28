/**
 * JSONLogic as a strict schema (D-040): one fixed-key option per allow-listed operator, generated
 * from ALLOWED_JSONLOGIC_OPS so the schema and the checker can't drift apart.
 */
import { ALLOWED_JSONLOGIC_OPS } from '@lender-match/core';
import { arr, obj, ref, str, type JsonSchema } from './json-schema';

export function jsonLogicDef(): JsonSchema {
  const operators = [...ALLOWED_JSONLOGIC_OPS].filter((op) => op !== 'var');
  return {
    anyOf: [
      { type: 'string' },
      { type: 'number' },
      { type: 'boolean' },
      { type: 'null' },
      arr(ref('logic')),
      obj({ var: str() }),
      ...operators.map((op) => obj({ [op]: arr(ref('logic')) })),
    ],
  };
}
