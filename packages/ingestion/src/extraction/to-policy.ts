/**
 * Turns the model's output into a core Policy (D-043): model notes become reviewer flags, text that
 * isn't a requirement becomes a clause with its category, a yes/no rule written as a list is
 * repaired (D-064), and empty optional values take their defaults. Then the core schemas check it, so problems surface as a list, not a crash.
 */
import { Policy, type PolicyInput } from '@lender-match/core';
import { booleanListRule } from './boolean-list';
import { buildChecklist, type ChecklistCatalog } from './checklist';

type ModelRule = Record<string, unknown> & { modelNotes?: string[] };
type ModelOutput = {
  lender: { name: string };
  programs: PolicyInput['programs'];
  rules: ModelRule[];
  unmapped: (Record<string, unknown> & { source: { page: number; quote: string }; reason: string })[];
  notRequirements: { source: { page: number; quote: string }; kind: string; note: string }[];
  ambiguousCoreFields?: { field: string; note: string }[];
};

const NOTE_MESSAGES: Record<string, string> = {
  not_desired: 'The lender says "not desired"; treated as a hard rule. Soften it if that reads wrong.',
};

/** A known note code gets its own flag; any other note is free text for the reviewer. */
const noteFlag = (note: string) =>
  NOTE_MESSAGES[note] ? { code: `model_${note}`, message: NOTE_MESSAGES[note] } : { code: 'model_note', message: note };

export const lenderSlug = (name: string): string =>
  name.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'lender';

/** With a catalog, the core-field checklist is built from the rules (D-045); without one it's left empty. */
export function toPolicy(raw: unknown, catalog?: ChecklistCatalog): { policy: Policy | null; issues: string[] } {
  const out = raw as ModelOutput;
  const input = {
    lender: { slug: lenderSlug(out.lender?.name ?? ''), name: out.lender?.name },
    programs: out.programs,
    rules: (out.rules ?? []).map(({ modelNotes = [], ...rule }) => ({
      ...booleanListRule(rule),
      flags: modelNotes.map(noteFlag),
    })),
    unmapped: [
      ...(out.unmapped ?? []).map((u) => ({ ...u, category: 'unmapped' })),
      ...(out.notRequirements ?? []).map((n) => ({ source: n.source, reason: n.note, category: 'not_a_requirement', kind: n.kind })),
    ],
  };
  const parsed = Policy.safeParse(input);
  if (parsed.success) {
    const coreChecklist = catalog ? buildChecklist(parsed.data, catalog, out.ambiguousCoreFields ?? []) : [];
    return { policy: { ...parsed.data, coreChecklist }, issues: [] };
  }
  return { policy: null, issues: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) };
}
