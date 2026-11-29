/** The lenders list, shared by every screen that needs it, and the "Edit as new draft" action (D-010). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { friendlyError } from '@/lib/friendly-error';
import { lenderPaths } from '@/lib/paths';

export const useLenders = () => useQuery({ queryKey: ['lenders'], queryFn: api.lenders });

/** Copies a version into a new draft, then opens that draft for review. */
export function useEditAsNewDraft() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: (versionId: string) => api.cloneVersion(versionId),
    onSuccess: async ({ policyVersionId, versionNo }) => {
      await queryClient.invalidateQueries({ queryKey: ['lenders'] });
      toast.success(`Draft ${versionNo} is ready. Your changes stay in it until you publish.`);
      navigate(lenderPaths.review(policyVersionId));
    },
    onError: (err) => toast.error(friendlyError(err)),
  });
}
