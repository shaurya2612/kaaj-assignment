/**
 * Builds the core-field checklist (D-013) in code instead of having the model write all of it (D-045):
 * a core field is covered when any rule or program reads it, directly or through a derived field
 * (business.years_in_business covers business.start_date); ambiguous when the model says so; and
 * otherwise not mentioned.
 */
import { collectVars, fieldsRead, type ChecklistItem, type Policy } from '@lender-match/core';

export type ChecklistCatalog = {
  coreFields: readonly string[];
  /** Derived field → the fields it's computed from. */
  derivedFrom: Readonly<Record<string, readonly string[]>>;
};

export function fieldsUsed(policy: Policy, derivedFrom: ChecklistCatalog['derivedFrom']): Set<string> {
  const used = new Set<string>();
  for (const rule of policy.rules) fieldsRead(rule).forEach((f) => used.add(f));
  for (const program of policy.programs) if (program.appliesWhen) collectVars(program.appliesWhen).forEach((f) => used.add(f));
  for (const f of [...used]) (derivedFrom[f] ?? []).forEach((source) => used.add(source));
  return used;
}

export function buildChecklist(
  policy: Policy,
  catalog: ChecklistCatalog,
  ambiguous: readonly { field: string; note: string }[],
): ChecklistItem[] {
  const used = fieldsUsed(policy, catalog.derivedFrom);
  const notes = new Map(ambiguous.map((a) => [a.field, a.note]));
  return catalog.coreFields.map((field) => {
    if (notes.has(field)) return { field, status: 'ambiguous', note: notes.get(field)! };
    return { field, status: used.has(field) ? 'covered' : 'not_mentioned', note: null };
  });
}
