/** Saving follow-up answers on a loan request: re-checks only the lenders they affect (D-015, D-086). */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { businessApi } from '@/lib/business-api';
import { friendlyError } from '@/lib/friendly-error';
import { businessKeys } from './use-businesses';

/** What to tell the reviewer once answers are saved. */
export function savedMessage(affected: number, checking: boolean): string {
  if (!checking) return 'Answers saved. They don’t change any lender’s answer for this request.';
  return `Answers saved. Checking ${affected} ${affected === 1 ? 'lender' : 'lenders'} again…`;
}

export function useSaveFollowUps(applicationId: string, onSaved?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (answers: Record<string, unknown>) => businessApi.saveFollowUpAnswers(applicationId, answers),
    onSuccess: (res) => {
      toast.success(savedMessage(res.affectedLenderIds.length, !!res.runId));
      void queryClient.invalidateQueries({ queryKey: businessKeys.results(applicationId) });
      void queryClient.invalidateQueries({ queryKey: businessKeys.application(applicationId) });
      onSaved?.();
    },
    onError: (err) => toast.error(friendlyError(err)),
  });
}
