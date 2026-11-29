/**
 * A reviewed lender policy as committed seed data (D-023, D-063): the published policy in portable
 * form, the reviewer's decision on each sentence that had no rule, notes on rules a reviewer added
 * without a sentence, and the extended questions the policy introduced. `guidelineFile` names the
 * lender's text in `.data/lender_guidelines/`, which every quote must come from.
 */
import { collectVars, FieldDefinition, fieldsRead, Policy } from '@lender-match/core';
import { z } from 'zod';
import type { VersionView } from '../repos/versions/load-version';
import { toPortablePolicy } from '../repos/versions/load-version';

export const ClauseDecision = z.object({
  /** Index into `policy.unmapped`. */
  clause: z.number().int().min(0),
  resolution: z.enum(['new_field', 'manual_check', 'dismissed']),
  note: z.string().nullable().default(null),
  /** Index into `policy.rules` of the rule the decision added, if any. */
  rule: z.number().int().min(0).nullable().default(null),
});
export type ClauseDecision = z.output<typeof ClauseDecision>;

export const LenderSeed = z
  .object({
    guidelineFile: z.string().regex(/^[a-z0-9_]+\.md$/),
    policy: Policy,
    decisions: z.array(ClauseDecision).default([]),
    reviewerSources: z.array(z.object({ rule: z.number().int().min(0), note: z.string().min(1) })).default([]),
    fields: z.array(FieldDefinition).default([]),
  })
  .superRefine((s, ctx) => {
    const bad = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });
    s.decisions.forEach((d, i) => {
      if (d.clause >= s.policy.unmapped.length) bad(['decisions', i, 'clause'], 'no such clause');
      if (d.rule !== null && d.rule >= s.policy.rules.length) bad(['decisions', i, 'rule'], 'no such rule');
    });
    s.reviewerSources.forEach((r, i) => r.rule >= s.policy.rules.length && bad(['reviewerSources', i, 'rule'], 'no such rule'));
  });
export type LenderSeed = z.output<typeof LenderSeed>;
export type LenderSeedInput = z.input<typeof LenderSeed>;

/**
 * The policy as a seed keeps it: only the sentences that needed a decision. Other text (headings,
 * boilerplate, broker terms, contact details) never blocks or decides anything, and leaving it out
 * keeps names, phone numbers and addresses out of the repo (D-023, D-063).
 */
export const seedPolicyOf = (policy: Policy): Policy => ({ ...policy, unmapped: policy.unmapped.filter((c) => c.category === 'unmapped') });

/** Every field a policy reads: in its rules, their conditions and its programs' conditions. */
export function policyFields(policy: Policy): Set<string> {
  const keys = new Set(policy.rules.flatMap((r) => [...fieldsRead(r)]));
  for (const p of policy.programs) for (const k of collectVars(p.appliesWhen)) keys.add(k);
  return keys;
}

/** A published version as seed data; `catalog` supplies the extended questions it reads. */
export function toLenderSeed(view: VersionView, catalog: FieldDefinition[], guidelineFile: string): LenderSeed {
  const policy = seedPolicyOf(toPortablePolicy(view));
  const kept = view.unmapped.filter((c) => c.category === 'unmapped');
  const ruleIndex = new Map(view.rules.map((r, i) => [r.id, i]));
  const used = policyFields(policy);
  return LenderSeed.parse({
    guidelineFile,
    policy,
    decisions: kept.flatMap((c, clause) =>
      c.resolution ? [{ clause, resolution: c.resolution, note: c.resolutionNote, rule: c.resolvedRuleId ? (ruleIndex.get(c.resolvedRuleId) ?? null) : null }] : [],
    ),
    reviewerSources: view.rules.flatMap((r, rule) => (r.reviewerSource ? [{ rule, note: r.reviewerSource }] : [])),
    // The documents that introduced them aren't seeded (D-023), so the link is dropped.
    fields: catalog.filter((f) => f.tier === 'extended' && used.has(f.key)).map((f) => ({ ...f, createdFromDocumentId: null })),
  });
}
