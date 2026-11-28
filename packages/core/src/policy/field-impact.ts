/**
 * Field impact, step 1 of 2 (D-031): how decisive each field is for one lender. Computed in
 * O(rules in that policy) when a version is published, and stored on it. Published versions never
 * change, so it never goes stale. Step 2, ranking across lenders, is in field-ranking.ts.
 */
import type { Severity } from '../enums';
import { collectVars } from '../jsonlogic';
import type { Policy } from './policy';
import type { Rule } from './rule';

/** How much one use of a field decides, by the severity of the rule it's in. */
export const SEVERITY_WEIGHT: Record<Severity, number> = {
  hard: 1,
  soft: 0.25,
  doc_requirement: 0.1,
  pricing: 0.1,
  manual_check: 0,
};

/** One field's importance within one lender. `weight` is in [0, 1]. */
export type FieldUse = { weight: number; hardRules: number };
/** One lender's summary: field key → use. Stored on the policy version as JSON. */
export type LenderFieldImpact = Record<string, FieldUse>;

type Accumulator = {
  /** Used in a lender-wide hard rule, or in a condition that gates one. */
  lenderWideHard: boolean;
  /** Programs that have a hard rule needing this field. */
  hardPrograms: Set<string>;
  /** Best weight from soft, document and pricing uses. */
  otherWeight: number;
  hardRules: number;
};

/**
 * Which fields a lender's policy reads, and how decisively.
 *
 * - A hard rule that applies to the whole lender gives weight 1: without the field the lender
 *   can't be decided at all.
 * - Hard rules in some programs give the share of programs they gate (3 of 4 → 0.75).
 * - Fields in a rule's `applies_when` count like the rule itself, because you need them to know
 *   whether the rule applies. Fields in a program's `applies_when` gate that one program.
 * - Soft, document and pricing rules add little (SEVERITY_WEIGHT); manual checks add nothing.
 * - Within a lender a field takes its highest weight, so 20 FICO rules still count once.
 */
export function lenderFieldImpact(policy: Policy): LenderFieldImpact {
  const acc = new Map<string, Accumulator>();
  const get = (key: string): Accumulator => {
    let a = acc.get(key);
    if (!a) {
      a = { lenderWideHard: false, hardPrograms: new Set(), otherWeight: 0, hardRules: 0 };
      acc.set(key, a);
    }
    return a;
  };

  for (const rule of policy.rules) {
    for (const field of fieldsRead(rule)) {
      const a = get(field);
      if (rule.severity === 'hard') {
        a.hardRules += 1;
        if (rule.program === null) a.lenderWideHard = true;
        else a.hardPrograms.add(rule.program);
      } else {
        a.otherWeight = Math.max(a.otherWeight, SEVERITY_WEIGHT[rule.severity]);
      }
    }
  }

  for (const program of policy.programs) {
    if (program.appliesWhen === null) continue;
    for (const field of collectVars(program.appliesWhen)) get(field).hardPrograms.add(program.key);
  }

  const programCount = Math.max(policy.programs.length, 1);
  const out: LenderFieldImpact = {};
  for (const [field, a] of acc) {
    const hardWeight = a.lenderWideHard ? 1 : a.hardPrograms.size / programCount;
    const weight = Math.min(1, Math.max(hardWeight, a.otherWeight));
    if (weight > 0) out[field] = { weight: round(weight), hardRules: a.hardRules };
  }
  return out;
}

/** Every field a rule needs: its own field, lookup dimensions, and variables in its logic. */
export function fieldsRead(rule: Rule): Set<string> {
  const fields = new Set<string>();
  if (rule.field !== null && rule.operator !== 'manual') fields.add(rule.field);
  if (rule.operator === 'lookup') rule.value.dims.forEach((d) => fields.add(d));
  if (rule.operator === 'expression') collectVars(rule.value).forEach((v) => fields.add(v));
  if (rule.appliesWhen !== null) collectVars(rule.appliesWhen).forEach((v) => fields.add(v));
  return fields;
}

const round = (n: number) => Math.round(n * 1000) / 1000;
