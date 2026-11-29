/**
 * Everything the reviewer has decided on a draft, gathered for a last look before publishing
 * (D-054): requirements they changed, sentences they decided on (with the requirement each added),
 * and requirements they rejected or approved. Requirements added by a decision are listed with it.
 */
import type { Clause, ReviewRule, Version } from '@/lib/api-types';

export type DecidedSentence = { clause: Clause; rule: ReviewRule | null };

export type Decisions = {
  changed: ReviewRule[];
  /** Rules the reviewer added without a sentence from the PDF (D-059). */
  added: ReviewRule[];
  sentences: DecidedSentence[];
  rejected: ReviewRule[];
  approved: ReviewRule[];
  count: number;
};

export function decisionsOf(version: Pick<Version, 'rules' | 'unmapped'>): Decisions {
  const sentences = version.unmapped
    .filter((c) => c.category === 'unmapped' && c.resolution)
    .map((clause) => ({ clause, rule: version.rules.find((r) => r.id === clause.resolvedRuleId) ?? null }));
  const fromSentence = new Set(sentences.map((s) => s.rule?.id).filter(Boolean));
  const added = version.rules.filter((r) => r.reviewerSource);
  const own = version.rules.filter((r) => !fromSentence.has(r.id) && !r.reviewerSource);
  // A change stays a change once a second reviewer approves it (D-070): it still has the rule as read.
  const changed = own.filter((r) => r.reviewStatus === 'edited' || (r.reviewStatus === 'approved' && r.original));
  const rejected = own.filter((r) => r.reviewStatus === 'rejected');
  const approved = own.filter((r) => r.reviewStatus === 'approved' && !r.original);
  return { changed, added, sentences, rejected, approved, count: changed.length + added.length + sentences.length + rejected.length + approved.length };
}

/** The PATCH that puts a changed requirement back as the policy had it, to be reviewed again. */
export function putBackPatch(rule: ReviewRule): Record<string, unknown> | null {
  if (!rule.original) return null;
  const { reviewStatus: _s, flags: _f, ...content } = rule.original;
  return { ...content, reviewStatus: 'pending' };
}
