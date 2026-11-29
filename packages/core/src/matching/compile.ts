/** Precompiles policy JSONLogic expressions and taxonomy ancestor/descendant maps for fast reuse. */
import { ancestorsAndSelf, type TaxonomyNode } from '../fields/taxonomy';
import { compileJsonLogic, type CompiledJsonLogic } from '../jsonlogic/evaluate';
import type { JsonLogic } from '../jsonlogic/schema';
import type { Policy } from '../policy/policy';
import type { TaxonomyCatalog } from './types';

export type TaxonomyLookupIndex = {
  ancestors: ReadonlyMap<string, ReadonlySet<string>>;
  descendants: ReadonlyMap<string, ReadonlySet<string>>;
};

export type TaxonomyIndex = {
  industries: TaxonomyLookupIndex;
  equipmentTypes: TaxonomyLookupIndex;
};

export type CompiledPolicy = {
  policy: Policy;
  expressions: ReadonlyMap<JsonLogic, CompiledJsonLogic>;
};

function indexNodes(nodes: readonly TaxonomyNode[]): TaxonomyLookupIndex {
  const ancestors = new Map<string, Set<string>>();
  const descendants = new Map<string, Set<string>>();
  for (const node of nodes) {
    const chain = ancestorsAndSelf(node.code, nodes);
    ancestors.set(node.code, new Set(chain));
    for (const anc of chain) {
      if (anc === node.code) continue;
      const set = descendants.get(anc) ?? new Set<string>();
      set.add(node.code);
      descendants.set(anc, set);
    }
  }
  return { ancestors, descendants };
}

/** Precomputes ancestor and descendant sets for every industry and equipment taxonomy node. */
export function buildTaxonomyIndex(taxonomy: TaxonomyCatalog): TaxonomyIndex {
  return {
    industries: indexNodes(taxonomy.industries),
    equipmentTypes: indexNodes(taxonomy.equipmentTypes),
  };
}

function collectCompiled(logic: JsonLogic | null, out: Map<JsonLogic, CompiledJsonLogic>): void {
  if (logic === null || out.has(logic)) return;
  if (typeof logic === 'object' && !Array.isArray(logic)) {
    const entries = Object.entries(logic);
    if (entries.length === 1) {
      const [op, raw] = entries[0]!;
      const args = Array.isArray(raw) ? raw : [raw];
      if (op === 'and' || op === 'or' || op === '!') {
        for (const item of args as JsonLogic[]) collectCompiled(item, out);
        return;
      }
    }
  }
  out.set(logic, compileJsonLogic(logic));
}

/** Precompiles all JSONLogic conditions and expression rules in a published policy. */
export function compilePolicy(policy: Policy): CompiledPolicy {
  const expressions = new Map<JsonLogic, CompiledJsonLogic>();
  for (const program of policy.programs) collectCompiled(program.appliesWhen, expressions);
  for (const rule of policy.rules) {
    collectCompiled(rule.appliesWhen, expressions);
    if (rule.operator === 'expression') collectCompiled(rule.value, expressions);
  }
  return { policy, expressions };
}
