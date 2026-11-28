import { readFileSync } from 'node:fs';
import { Ajv } from 'ajv';
import { describe, expect, it } from 'vitest';
import { extractionOutputSchema } from '../output-schema';
import { ruleDef } from '../rule-schema';

const schema = extractionOutputSchema();
const validate = new Ajv({ strict: false, allErrors: true }).compile(schema);
const load = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

/** Every object in a strict schema lists all its properties as required and allows nothing else. */
function strictProblems(node: unknown, path = '$'): string[] {
  if (Array.isArray(node)) return node.flatMap((n, i) => strictProblems(n, `${path}[${i}]`));
  if (!node || typeof node !== 'object') return [];
  const s = node as Record<string, unknown>;
  const problems: string[] = [];
  if (s.type === 'object') {
    const keys = Object.keys((s.properties as object) ?? {});
    if (s.additionalProperties !== false) problems.push(`${path}: additionalProperties must be false`);
    if (JSON.stringify(s.required) !== JSON.stringify(keys)) problems.push(`${path}: every property must be required`);
  }
  return [...problems, ...Object.entries(s).flatMap(([k, v]) => strictProblems(v, `${path}.${k}`))];
}

/** An answer key rule reshaped to what the model writes: only its operator's properties, plus confidence. */
const propsByOperator = new Map(
  (ruleDef().anyOf as { properties: Record<string, { enum?: string[] }> }[]).map((o) => [o.properties.operator!.enum![0]!, Object.keys(o.properties)]),
);
function asModelOutput(key: Record<string, unknown> & { rules: Record<string, unknown>[] }) {
  const rules = key.rules.map((r) => {
    const withConf: Record<string, unknown> = { ...r, confidence: 100, terms: (r.terms as object[]).map((t) => ({ ...t, confidence: 100 })) };
    return Object.fromEntries(propsByOperator.get(r.operator as string)!.map((p) => [p, withConf[p] ?? null]));
  });
  const { coreChecklist: _c, ...rest } = key;
  return { ...rest, rules, ambiguousCoreFields: [] };
}

describe('extractionOutputSchema', () => {
  it('follows strict structured-output rules everywhere', () => {
    expect(strictProblems(schema)).toEqual([]);
  });

  it("accepts the prompt's worked example, so the example always matches the schema", () => {
    const ok = validate(load('../../prompt/example-output.json'));
    expect(validate.errors ?? []).toEqual([]);
    expect(ok).toBe(true);
  });

  it.each(['northwind', 'harbor-point', 'cedar-medical'])('accepts the %s answer key in model-output form', (name) => {
    const ok = validate(asModelOutput(load(`../../../../test/fixtures/${name}/expected.json`)));
    expect(validate.errors ?? []).toEqual([]);
    expect(ok).toBe(true);
  });

  it('rejects JSONLogic operators outside the allow-list, a check with a document severity, and properties an operator does not use', () => {
    const base = load('../../prompt/example-output.json');
    const reduce = structuredClone(base);
    reduce.rules[0].appliesWhen = { reduce: [[1], 0] };
    expect(validate(reduce)).toBe(false);
    const wrongSeverity = structuredClone(base);
    wrongSeverity.rules[0].severity = 'doc_requirement';
    expect(validate(wrongSeverity)).toBe(false);
    const extraMessage = structuredClone(base);
    extraMessage.rules[0].message = 'not used by min rules (D-045)';
    expect(validate(extraMessage)).toBe(false);
  });
});
