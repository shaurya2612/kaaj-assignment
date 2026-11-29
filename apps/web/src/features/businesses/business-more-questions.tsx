/**
 * The business page's "Answer more questions" (D-094). Once a loan request has been checked, only
 * profile questions that could change a lender's answer are offered, most useful first; saving
 * re-checks those lenders, and the next useful questions appear as the checks finish. Before any
 * check, the questions most lenders ask come first (D-031).
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { Taxonomy } from '@/lib/api-types';
import { businessApi } from '@/lib/business-api';
import type { SavedBusinessAnswers } from '@/lib/business-api-types';
import { friendlyError } from '@/lib/friendly-error';
import { MoreQuestionsPanel } from './more-questions-panel';
import { questionsByImpact, type OfferedQuestion } from './more-questions';
import { businessKeys, useBusinessQuestions, useFormFields } from './use-businesses';

type BusinessMoreQuestionsProps = {
  businessId: string;
  answers: Readonly<Record<string, unknown>>;
  taxonomy?: Taxonomy;
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What to tell the operator once answers are saved. */
export function savedBusinessMessage(saved: SavedBusinessAnswers): string {
  const checking = saved.rechecked.length
    ? ` Checking ${plural(saved.affectedLenderIds.length, 'lender', 'lenders')} again on ${plural(saved.rechecked.length, 'loan request', 'loan requests')}…`
    : '';
  const waiting = saved.skipped.length ? ` ${plural(saved.skipped.length, 'request is', 'requests are')} still being checked and will show that answers changed.` : '';
  return checking || waiting ? `Answers saved.${checking}${waiting}` : 'Answers saved. They’ll be used on every loan request for this business.';
}

const blank = (v: unknown) => v === undefined || v === null || v === '';

export function BusinessMoreQuestions({ businessId, answers, taxonomy }: BusinessMoreQuestionsProps) {
  const queryClient = useQueryClient();
  const ranked = useFormFields({ scope: 'profile', tier: 'extended', ranked: true });
  const useful = useBusinessQuestions(businessId);
  const save = useMutation({
    mutationFn: (given: Record<string, unknown>) => businessApi.saveBusinessAnswers(businessId, given),
    onSuccess: (saved) => {
      toast.success(savedBusinessMessage(saved));
      void queryClient.invalidateQueries({ queryKey: businessKeys.detail(businessId) });
      void queryClient.invalidateQueries({ queryKey: ['applications'] });
    },
    onError: (err) => toast.error(friendlyError(err)),
  });

  const checked = (useful.data?.checkedRequests ?? 0) > 0;
  const questions: OfferedQuestion[] = checked
    ? useful.data!.questions.filter((q) => q.definition && blank(answers[q.field])).map((q) => ({ field: q.definition!, note: q.reason }))
    : questionsByImpact(ranked.data ?? [], answers);

  if (checked && !questions.length) {
    return useful.data?.checking ? <p className="text-sm text-muted-foreground">Checking lenders again… more useful questions may appear.</p> : null;
  }
  return (
    <MoreQuestionsPanel
      description={
        checked
          ? 'These could change a lender’s answer on this business’s loan requests, most useful first. Saving checks those lenders again, and more questions may follow.'
          : 'Some lenders ask for more than the core profile. These questions are checked by the most lenders first; answer what you know and skip the rest.'
      }
      questions={questions}
      saved={answers}
      taxonomy={taxonomy}
      saving={save.isPending}
      submitLabel="Save answers"
      onSubmit={(given) => save.mutate(given)}
    />
  );
}
