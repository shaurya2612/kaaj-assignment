/**
 * Data for the review screen: the field catalog (loaded once, kept for the session) and the actions a
 * reviewer takes on a draft. Every action refreshes the draft and its changes since the published version, and failures are told in plain words.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { toast } from 'sonner';
import { api, type Resolution } from '@/lib/api';
import { buildCatalog } from '@/lib/catalog';
import { friendlyError } from '@/lib/friendly-error';

/** The catalog as this draft sees it: active fields plus its own provisional questions (D-056). */
export function useCatalog(versionId?: string) {
  const fields = useQuery({ queryKey: ['fields', versionId ?? null], queryFn: () => api.fields(versionId), staleTime: Infinity });
  const taxonomy = useQuery({ queryKey: ['taxonomy'], queryFn: api.taxonomy, staleTime: Infinity });
  const catalog = useMemo(
    () => (fields.data && taxonomy.data ? buildCatalog(fields.data, taxonomy.data) : undefined),
    [fields.data, taxonomy.data],
  );
  return { catalog, isError: fields.isError || taxonomy.isError };
}

export function useReviewActions(versionId: string) {
  const queryClient = useQueryClient();
  const refresh = () =>
    Promise.all([queryClient.invalidateQueries({ queryKey: ['version', versionId] }), queryClient.invalidateQueries({ queryKey: ['diff', versionId] })]);
  const onError = (err: unknown) => toast.error(friendlyError(err));

  const updateRule = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Record<string, unknown> }) => api.updateRule(id, patch),
    onSuccess: refresh,
    onError,
  });
  const resolveClause = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Resolution }) => api.resolveClause(id, body),
    onSuccess: refresh,
    onError,
  });
  /** A refused question is an answer, not an error: the caller shows its review. */
  const addQuestion = useMutation({
    mutationFn: ({ clauseId, field, useAnyway }: { clauseId: string; field: Record<string, unknown>; useAnyway?: boolean }) =>
      api.addQuestion(clauseId, field, useAnyway),
    onSuccess: (res) => (res.field ? queryClient.invalidateQueries({ queryKey: ['fields'] }) : undefined),
    onError,
  });
  const addDraftQuestion = useMutation({
    mutationFn: ({ field, reviewerSource, useAnyway }: { field: Record<string, unknown>; reviewerSource: string; useAnyway?: boolean }) =>
      api.addDraftQuestion(versionId, field, reviewerSource, useAnyway),
    onSuccess: (res) => (res.field ? queryClient.invalidateQueries({ queryKey: ['fields'] }) : undefined),
    onError,
  });
  const addRule = useMutation({ mutationFn: (rule: Record<string, unknown>) => api.addRule(versionId, rule), onSuccess: refresh, onError });
  const deleteRule = useMutation({ mutationFn: (id: string) => api.deleteRule(id), onSuccess: refresh, onError });
  const reopenClause = useMutation({ mutationFn: (id: string) => api.reopenClause(id), onSuccess: refresh, onError });
  const publish = useMutation({
    mutationFn: () => api.publish(versionId),
    onSuccess: async () => {
      toast.success('Published. This is now the policy used for matching.');
      await Promise.all([refresh(), queryClient.invalidateQueries({ queryKey: ['lenders'] })]);
    },
    onError,
  });
  return { updateRule, resolveClause, addQuestion, addDraftQuestion, addRule, deleteRule, reopenClause, publish };
}
