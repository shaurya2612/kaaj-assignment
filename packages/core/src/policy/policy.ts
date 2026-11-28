/**
 * A lender policy in portable form: what extraction produces, what the review screen edits, what
 * seed files store, and what the matcher evaluates. The database stores the same shape across
 * the policy_versions, programs, rules and unmapped_clauses tables.
 */
import { z } from 'zod';
import { FieldKey } from '../fields/field-definition';
import { JsonLogic } from '../jsonlogic';
import { Rule, SourceRef } from './rule';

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

/** Text the extractor couldn't map to a field and operator (D-014). */
export const UnmappedClause = z.object({
  source: SourceRef,
  reason: z.string().min(1),
});
export type UnmappedClause = z.output<typeof UnmappedClause>;

export const Policy = z
  .object({
    lender: z.object({
      slug: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'lender slugs are kebab-case, e.g. "stearns-bank"'),
      name: z.string().min(1),
    }),
    programs: z.array(Program),
    rules: z.array(Rule),
    unmapped: z.array(UnmappedClause).default([]),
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
