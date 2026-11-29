/**
 * Approving, rejecting or undoing many policy rules at once (D-061): one change per rule, the same as
 * on its card, then one refresh. Says how many went through, and how many didn't.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { ACTIONS, type ReviewAction } from './review-actions';

const rules = (n: number) => `${n} policy ${n === 1 ? 'rule' : 'rules'}`;

export function useBulkReview(versionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ ids, action }: { ids: string[]; action: ReviewAction }) => {
      const results = await Promise.allSettled(ids.map((id) => api.updateRule(id, { reviewStatus: ACTIONS[action].to })));
      return { done: results.filter((r) => r.status === 'fulfilled').length, failed: results.filter((r) => r.status === 'rejected').length };
    },
    onSuccess: ({ done, failed }, { action }) => {
      if (done) toast.success(`${ACTIONS[action].done}: ${rules(done)}.`);
      if (failed) toast.error(`${rules(failed)} couldn’t be saved. Refresh the page and try them again.`);
    },
    onSettled: () =>
      Promise.all([queryClient.invalidateQueries({ queryKey: ['version', versionId] }), queryClient.invalidateQueries({ queryKey: ['diff', versionId] })]),
  });
}
