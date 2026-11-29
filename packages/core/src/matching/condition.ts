/** Taxonomy-aware and short-circuiting JSONLogic evaluation for conditions and expressions (D-017, D-028). */
import type { FieldDefinition } from '../fields/field-definition';
import type { TaxonomyNode } from '../fields/taxonomy';
import { evaluateJsonLogic, toNested, type CompiledJsonLogic, type JsonLogicResult } from '../jsonlogic/evaluate';
import type { JsonLogic } from '../jsonlogic/schema';
import type { TaxonomyIndex, TaxonomyLookupIndex } from './compile';
import { matchTaxonomyCode, taxonomyIndexFor, taxonomyNodesFor } from './taxonomy-match';
import type { FeatureMap, TaxonomyCatalog } from './types';

export type ConditionOptions = {
  nested?: Record<string, unknown>;
  compiled?: ReadonlyMap<JsonLogic, CompiledJsonLogic>;
  taxonomyIndex?: TaxonomyIndex;
};

const varKeyOf = (node: unknown): string | undefined => {
  if (!node || typeof node !== 'object' || Array.isArray(node) || !('var' in node)) return undefined;
  const raw = (node as { var: unknown }).var;
  const name = Array.isArray(raw) ? raw[0] : raw;
  return typeof name === 'string' && name.length > 0 ? name : undefined;
};

function evalBoolList(
  items: readonly JsonLogic[],
  shortCircuitOn: boolean,
  features: FeatureMap,
  taxonomy: TaxonomyCatalog,
  catalogMap: ReadonlyMap<string, FieldDefinition>,
  options: ConditionOptions,
): JsonLogicResult {
  const missing: string[] = [];
  for (const item of items) {
    const res = evaluateCondition(item, features, taxonomy, catalogMap, options);
    if (res.status === 'missing') missing.push(...res.fields);
    else if (Boolean(res.value) === shortCircuitOn) return { status: 'ok', value: shortCircuitOn };
  }
  if (missing.length > 0) return { status: 'missing', fields: [...new Set(missing)] };
  return { status: 'ok', value: !shortCircuitOn };
}

function evalTaxonomyLookup(
  fieldKey: string,
  listed: readonly string[],
  negated: boolean,
  features: FeatureMap,
  nodes: readonly TaxonomyNode[],
  index?: TaxonomyLookupIndex,
): JsonLogicResult {
  const val = features[fieldKey];
  if (val == null || val === '') return { status: 'missing', fields: [fieldKey] };
  const result = matchTaxonomyCode(String(val), listed, nodes, index);
  if (result === 'ambiguous') return { status: 'missing', fields: [fieldKey] };
  const matched = result === 'match';
  return { status: 'ok', value: negated ? !matched : matched };
}

/** Evaluates a JSONLogic condition or expression with taxonomy hierarchy and short-circuiting. */
export function evaluateCondition(
  logic: JsonLogic,
  features: FeatureMap,
  taxonomy: TaxonomyCatalog,
  catalogMap: ReadonlyMap<string, FieldDefinition>,
  options?: ConditionOptions,
): JsonLogicResult {
  const opts: ConditionOptions = options?.nested ? options : { ...options, nested: toNested(features) };
  if (logic !== null && typeof logic === 'object' && !Array.isArray(logic)) {
    const entries = Object.entries(logic);
    if (entries.length === 1) {
      const [op, raw] = entries[0]!;
      const args = Array.isArray(raw) ? raw : [raw];
      if (op === 'and') return evalBoolList(args as JsonLogic[], false, features, taxonomy, catalogMap, opts);
      if (op === 'or') return evalBoolList(args as JsonLogic[], true, features, taxonomy, catalogMap, opts);
      if (op === '!') {
        const inner = evaluateCondition(args[0] as JsonLogic, features, taxonomy, catalogMap, opts);
        return inner.status === 'missing' ? inner : { status: 'ok', value: !inner.value };
      }
      if (op === 'in' && args.length === 2 && Array.isArray(args[1])) {
        const key = varKeyOf(args[0]);
        const nodes = key ? taxonomyNodesFor(key, catalogMap, taxonomy) : null;
        if (key && nodes) {
          return evalTaxonomyLookup(key, args[1].map(String), false, features, nodes, taxonomyIndexFor(key, catalogMap, opts.taxonomyIndex));
        }
      }
      if ((op === '==' || op === '===' || op === '!=' || op === '!==') && args.length === 2) {
        const key = varKeyOf(args[0]) ?? varKeyOf(args[1]);
        const code = varKeyOf(args[0]) ? args[1] : args[0];
        const nodes = key ? taxonomyNodesFor(key, catalogMap, taxonomy) : null;
        if (key && nodes && typeof code === 'string' && code.length > 0) {
          return evalTaxonomyLookup(key, [code], op.startsWith('!'), features, nodes, taxonomyIndexFor(key, catalogMap, opts.taxonomyIndex));
        }
      }
    }
  }
  return evaluateJsonLogic(logic, features, opts);
}
