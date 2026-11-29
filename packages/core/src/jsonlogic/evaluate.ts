/** Evaluating and precompiling JSONLogic against an application's features (D-011, D-016, D-028). */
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

export type CompiledJsonLogic = {
  vars: readonly string[];
  nullTested: ReadonlySet<string>;
  run: (nested: Record<string, unknown>) => unknown;
};

export type JsonLogicOptions = {
  nested?: Record<string, unknown>;
  compiled?: ReadonlyMap<JsonLogic, CompiledJsonLogic>;
};

export type JsonLogicResult = { status: 'ok'; value: unknown } | { status: 'missing'; fields: string[] };

/** Precompiles one JSONLogic node and caches its variable sets for repeated evaluations. */
export function compileJsonLogic(logic: JsonLogic): CompiledJsonLogic {
  const fn = engine.build(logic) as (data: Record<string, unknown>) => unknown;
  return {
    vars: collectVars(logic),
    nullTested: nullTestedVars(logic),
    run: (nested) => fn(nested),
  };
}

function evalLeaf(
  logic: JsonLogic,
  features: Readonly<Record<string, unknown>>,
  nested: Record<string, unknown>,
  compiled?: ReadonlyMap<JsonLogic, CompiledJsonLogic>,
): JsonLogicResult {
  const entry = compiled?.get(logic);
  const vars = entry ? entry.vars : collectVars(logic);
  const nullTested = entry ? entry.nullTested : nullTestedVars(logic);
  const missing = vars.filter((name) => features[name] == null && !nullTested.has(name));
  if (missing.length > 0) return { status: 'missing', fields: missing };
  return { status: 'ok', value: entry ? entry.run(nested) : engine.run(logic, nested) };
}

function evalNode(
  logic: JsonLogic,
  features: Readonly<Record<string, unknown>>,
  nested: Record<string, unknown>,
  compiled?: ReadonlyMap<JsonLogic, CompiledJsonLogic>,
): JsonLogicResult {
  if (logic !== null && typeof logic === 'object' && !Array.isArray(logic)) {
    const entries = Object.entries(logic);
    if (entries.length === 1) {
      const [op, raw] = entries[0]!;
      const args = Array.isArray(raw) ? raw : [raw];
      if (op === 'and' || op === 'or') {
        const stopOn = op === 'or';
        const missing: string[] = [];
        for (const item of args as JsonLogic[]) {
          const res = evalNode(item, features, nested, compiled);
          if (res.status === 'missing') missing.push(...res.fields);
          else if (Boolean(res.value) === stopOn) return { status: 'ok', value: stopOn };
        }
        return missing.length ? { status: 'missing', fields: [...new Set(missing)] } : { status: 'ok', value: !stopOn };
      }
      if (op === '!') {
        const inner = evalNode(args[0] as JsonLogic, features, nested, compiled);
        return inner.status === 'missing' ? inner : { status: 'ok', value: !inner.value };
      }
    }
  }
  return evalLeaf(logic, features, nested, compiled);
}

/**
 * Evaluates an expression against a flat feature map using Kleene 3-valued short-circuiting.
 * Builds `toNested(features)` once unless a pre-built `nested` object is supplied.
 */
export function evaluateJsonLogic(
  logic: JsonLogic,
  features: Readonly<Record<string, unknown>>,
  options?: JsonLogicOptions,
): JsonLogicResult {
  const nested = options?.nested ?? toNested(features);
  return evalNode(logic, features, nested, options?.compiled);
}
