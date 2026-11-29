/**
 * The policy as one document of sections (D-096): "For every deal", then each program, every rule
 * marked unchanged, added, removed or changed against the version used for matching, like a git
 * diff of the policy written out. With nothing to compare with, every rule is unchanged.
 * Built from the D-048 comparison.
 */
import type { PolicyDiff, ProgramField, Rule } from '@lender-match/core';
import { stableJson } from '@lender-match/core/browser';
import type { Program } from '@/lib/api-types';
import { byGroup, sectionsOf } from './policy-sections';

export type DiffLine =
  | { kind: 'same' | 'added' | 'removed'; rule: Rule }
  | { kind: 'changed'; before: Rule; after: Rule };

export type DocSection = {
  /** Unique within the document, for links from the outline. */
  id: string;
  title: string;
  /** The draft's program, for who it's for; null for "For every deal" or a removed program. */
  program: Program | null;
  /** How the program itself changed; null for "For every deal" or an unchanged program. */
  programChange: 'added' | 'removed' | 'changed' | null;
  programFields: ProgramField[];
  lines: DiffLine[];
};

/** A rule's content, without review details, so a draft rule and its compared copy match. */
const contentKey = (r: Rule) =>
  stableJson({ program: r.program, field: r.field, operator: r.operator, value: r.value, appliesWhen: r.appliesWhen, severity: r.severity, whenMissing: r.whenMissing, message: r.message });

export const lineRule = (l: DiffLine): Rule => (l.kind === 'changed' ? l.after : l.rule);
export const changesIn = (s: DocSection) => s.lines.filter((l) => l.kind !== 'same').length + (s.programChange ? 1 : 0);

type Named = Pick<Program, 'key' | 'name'>;
const NO_DIFF: PolicyDiff = { programs: { added: [], removed: [], changed: [] }, rules: { added: [], removed: [], changed: [], unchanged: 0 } };

export function documentSections(
  diff: PolicyDiff | null,
  draftRules: readonly Rule[],
  draftPrograms: readonly Program[],
  publishedPrograms: readonly Named[] = draftPrograms,
): DocSection[] {
  const d = diff ?? NO_DIFF;
  const added = new Set(d.rules.added.map(contentKey));
  const changed = new Map(d.rules.changed.map((c) => [contentKey(c.after), c.before]));
  // A removed rule belongs to its program by name: keys can differ between versions.
  const publishedName = new Map(publishedPrograms.map((p) => [p.key, p.name]));
  const removedIn = (name: string | null) => d.rules.removed.filter((r) => (r.program === null ? null : (publishedName.get(r.program) ?? r.program)) === name);

  const sections: DocSection[] = sectionsOf(draftPrograms).map((s) => {
    const lines: DiffLine[] = draftRules
      .filter((r) => r.program === s.key)
      .map((rule) => {
        const key = contentKey(rule);
        const before = changed.get(key);
        if (before) return { kind: 'changed', before, after: rule };
        return { kind: added.has(key) ? 'added' : 'same', rule };
      });
    for (const rule of removedIn(s.program?.name ?? null)) lines.push({ kind: 'removed', rule });
    const progChange = s.program ? d.programs.changed.find((c) => c.after.name === s.program!.name) : undefined;
    const isNew = !!s.program && d.programs.added.some((p) => p.name === s.program!.name);
    return {
      id: s.key ?? 'every-deal',
      title: s.title,
      program: s.program,
      programChange: isNew ? 'added' : progChange ? 'changed' : null,
      programFields: progChange?.changed ?? [],
      lines: byGroup(lines, lineRule),
    };
  });

  // A program the draft dropped: its heading and every rule it had, all removed.
  if (diff) {
    const draftNames = new Set(draftPrograms.map((p) => p.name));
    const dropped = [...new Set([...d.programs.removed.map((p) => p.name), ...publishedPrograms.map((p) => p.name)])].filter((n) => !draftNames.has(n));
    for (const name of dropped) {
      const lines = removedIn(name).map((rule) => ({ kind: 'removed' as const, rule }));
      sections.push({ id: `removed-${name}`, title: name, program: null, programChange: 'removed', programFields: [], lines: byGroup(lines, lineRule) });
    }
  }
  return sections.filter((s) => s.lines.length || s.program || s.programChange);
}
