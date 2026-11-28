/** Evaluating JSONLogic against an application's features. */
import { LogicEngine } from 'json-logic-engine';
import type { JsonLogic } from './schema';
import { collectVars, nullTestedVars } from './vars';

/** Turns a flat feature map (`{"loan.amount": 85000}`) into the nested shape JSONLogic reads. */
export function toNested(flat: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(flat)) {
    const parts = key.split('.');
    let node = out;
    for (const part of parts.slice(0, -1)) {
      const next = node[part];
      if (next === null || typeof next !== 'object') node[part] = {};
      node = node[part] as Record<string, unknown>;
    }
    node[parts[parts.length - 1]!] = value;
  }
  return out;
}

const engine = new LogicEngine();
// ratio(a, b) = a / b, or null when either side is missing or b is 0.
engine.addMethod('ratio', ([a, b]: [unknown, unknown]) =>
  typeof a === 'number' && typeof b === 'number' && b !== 0 ? a / b : null,
);

export type JsonLogicResult = { status: 'ok'; value: unknown } | { status: 'missing'; fields: string[] };

/**
 * Evaluates an expression against a flat feature map. If any field it reads is missing (undefined
 * or null), it isn't evaluated and the missing fields are returned instead, so callers can report
 * UNKNOWN rather than a false FAIL (D-016). Fields compared with null on purpose may be missing (D-028).
 */
export function evaluateJsonLogic(logic: JsonLogic, features: Readonly<Record<string, unknown>>): JsonLogicResult {
  const nullTested = nullTestedVars(logic);
  const missing = collectVars(logic).filter((name) => features[name] == null && !nullTested.has(name));
  if (missing.length > 0) return { status: 'missing', fields: missing };
  return { status: 'ok', value: engine.run(logic, toNested(features)) };
}
