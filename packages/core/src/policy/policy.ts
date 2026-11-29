/**
 * A lender policy in portable form: what extraction produces, what the review screen edits, what
 * seed files store, and what the matcher evaluates. The database stores the same shape across
 * the policy_versions, programs, rules and unmapped_clauses tables.
 */
import { z } from 'zod';
import { CHECKLIST_STATUSES, CLAUSE_CATEGORIES, CLAUSE_KINDS, NOT_REQUIREMENT_KINDS, UNMAPPED_KINDS } from '../enums';
import { FieldKey } from '../fields/field-definition';
import { JsonLogic } from '../jsonlogic';
import { Rule, SourceRef } from './rule';

const UNMAPPED: readonly string[] = UNMAPPED_KINDS;
const NOT_REQUIREMENT: readonly string[] = NOT_REQUIREMENT_KINDS;
/** Uncovered text has no kind: nobody has read it yet. */
const KINDS_BY_CATEGORY: Record<string, readonly string[]> = { unmapped: UNMAPPED, not_a_requirement: NOT_REQUIREMENT, uncovered: [] };

/** A program or tier (D-020: a flat, ranked list). */
export const Program = z.object({
  /** Stable key within the policy, used by rules to point at their program. */
  key: z.string().regex(/^[a-z0-9][a-z0-9_]*$/, 'program keys are snake_case, e.g. "tier_1"'),
  name: z.string().min(1),
  /** 1 is the best program. Programs that are alternatives (e.g. Apex A and Medical A) can share a rank. */
  rank: z.number().int().min(1),
  appliesWhen: JsonLogic.nullable().default(null),
  description: z.string().nullable().default(null),
  rateNote: z.string().nullable().default(null),
  source: SourceRef.nullable().default(null),
});
export type Program = z.output<typeof Program>;

/**
 * Extracted text that isn't a rule (D-014, D-038, D-043): an unmapped requirement waiting for a
 * code or field, or text that isn't a requirement at all (boilerplate, broker terms, lender process).
 */
export const UnmappedClause = z
  .object({
    source: SourceRef,
    reason: z.string().min(1),
    category: z.enum(CLAUSE_CATEGORIES).default('unmapped'),
    kind: z.enum(CLAUSE_KINDS).nullable().default(null),
    /** The lender's wording that needs a code or field, e.g. "Crypto mining". */
    term: z.string().min(1).nullable().default(null),
    /** Codes or fields the model looked at and rejected, for the duplicate check (D-039). */
    candidatesConsidered: z.array(z.string().min(1)).default([]),
    /** Why a proposed field may screen on a protected characteristic (D-039); null when none. */
    fairLendingConcern: z.string().min(1).nullable().default(null),
  })
  .refine((c) => c.kind === null || (KINDS_BY_CATEGORY[c.category] ?? []).includes(c.kind), {
    path: ['kind'],
    message: 'kind must match the category',
  });
export type UnmappedClause = z.output<typeof UnmappedClause>;

/** One core field's coverage in an extracted policy (D-013). */
export const ChecklistItem = z.object({
  field: FieldKey,
  status: z.enum(CHECKLIST_STATUSES),
  note: z.string().min(1).nullable().default(null),
});
export type ChecklistItem = z.output<typeof ChecklistItem>;

export const Policy = z
  .object({
    lender: z.object({
      slug: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'lender slugs are kebab-case, e.g. "stearns-bank"'),
      name: z.string().min(1),
    }),
    programs: z.array(Program),
    rules: z.array(Rule),
    unmapped: z.array(UnmappedClause).default([]),
    coreChecklist: z.array(ChecklistItem).default([]),
  })
  .superRefine((policy, ctx) => {
    const keys = new Set<string>();
    policy.programs.forEach((p, i) => {
      if (keys.has(p.key)) {
        ctx.addIssue({ code: 'custom', path: ['programs', i, 'key'], message: `duplicate program key "${p.key}"` });
      }
      keys.add(p.key);
    });
    policy.rules.forEach((r, i) => {
      if (r.program !== null && !keys.has(r.program)) {
        ctx.addIssue({
          code: 'custom',
          path: ['rules', i, 'program'],
          message: `rule points at unknown program "${r.program}"`,
        });
      }
    });
  });
export type Policy = z.output<typeof Policy>;
export type PolicyInput = z.input<typeof Policy>;

// Re-exported for convenience.
export { FieldKey };
