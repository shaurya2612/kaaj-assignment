/** The business page's "Answer more questions": extra profile questions, most decisive first (D-031). */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { Taxonomy } from '@/lib/api-types';
import { businessApi } from '@/lib/business-api';
import { friendlyError } from '@/lib/friendly-error';
import { MoreQuestionsPanel } from './more-questions-panel';
import { questionsByImpact } from './more-questions';
import { businessKeys, useFormFields } from './use-businesses';

type BusinessMoreQuestionsProps = {
  businessId: string;
  answers: Readonly<Record<string, unknown>>;
  hasOpenRequests: boolean;
  taxonomy?: Taxonomy;
};

export function BusinessMoreQuestions({ businessId, answers, hasOpenRequests, taxonomy }: BusinessMoreQuestionsProps) {
  const queryClient = useQueryClient();
  const ranked = useFormFields({ scope: 'profile', tier: 'extended', ranked: true });
  const save = useMutation({
    mutationFn: (given: Record<string, unknown>) => businessApi.updateBusiness(businessId, { answers: given }),
    onSuccess: () => {
      toast.success(
        hasOpenRequests
          ? 'Answers saved. Each loan request shows that its answers changed until you check lenders again.'
          : 'Answers saved. They’ll be used on every loan request for this business.',
      );
      void queryClient.invalidateQueries({ queryKey: businessKeys.detail(businessId) });
      void queryClient.invalidateQueries({ queryKey: ['applications'] });
    },
    onError: (err) => toast.error(friendlyError(err)),
  });

  return (
    <MoreQuestionsPanel
      description="Some lenders ask for more than the core profile. These questions are checked by the most lenders first; answer what you know and skip the rest."
      questions={questionsByImpact(ranked.data ?? [], answers)}
      saved={answers}
      taxonomy={taxonomy}
      saving={save.isPending}
      submitLabel="Save answers"
      onSubmit={(given) => save.mutate(given)}
    />
  );
}
