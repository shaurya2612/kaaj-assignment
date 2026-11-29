/**
 * What a reviewer can do to a policy rule's review status, in one place, so a rule's card and the bulk
 * bar always offer the same thing (D-061). A bulk action is offered only when every selected rule
 * allows it on its own.
 */
import type { ReviewRule, ReviewStatus } from '@/lib/api-types';

export type ReviewAction = 'approve' | 'unapprove' | 'reject' | 'unreject';

export const ACTIONS: Record<ReviewAction, { label: string; to: ReviewStatus; done: string }> = {
  approve: { label: 'Approve', to: 'approved', done: 'Approved' },
  unapprove: { label: 'Undo approval', to: 'pending', done: 'Moved back to not reviewed' },
  reject: { label: 'Reject', to: 'rejected', done: 'Rejected' },
  unreject: { label: 'Undo reject', to: 'pending', done: 'Brought back' },
};

/**
 * Approve while not reviewed or after a change (a second reviewer can confirm it, D-070), undo an
 * approval, reject anything not rejected, undo a reject.
 */
export function actionsFor(rule: Pick<ReviewRule, 'reviewStatus'>): ReviewAction[] {
  if (rule.reviewStatus === 'rejected') return ['unreject'];
  const actions: ReviewAction[] = [];
  if (rule.reviewStatus === 'pending' || rule.reviewStatus === 'edited') actions.push('approve');
  if (rule.reviewStatus === 'approved') actions.push('unapprove');
  actions.push('reject');
  return actions;
}

/** The actions every one of these rules allows; none for an empty selection. */
export function commonActions(rules: Pick<ReviewRule, 'reviewStatus'>[]): ReviewAction[] {
  if (!rules.length) return [];
  return (Object.keys(ACTIONS) as ReviewAction[]).filter((a) => rules.every((r) => actionsFor(r).includes(a)));
}
