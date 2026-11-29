/** The loan request's "Answer more questions": ranked by what each answer could change for its lenders. */
import type { Taxonomy } from '@/lib/api-types';
import type { NextQuestionItem } from '@/lib/underwriting-api-types';
import { MoreQuestionsPanel } from './more-questions-panel';
import { questionsForRequest } from './more-questions';
import { useFormFields } from './use-businesses';
import { useSaveFollowUps } from './use-follow-ups';

type RequestMoreQuestionsProps = {
  applicationId: string;
  answers: Readonly<Record<string, unknown>>;
  nextQuestions: readonly NextQuestionItem[];
  taxonomy?: Taxonomy;
  checking: boolean;
};

export function RequestMoreQuestions({ applicationId, answers, nextQuestions, taxonomy, checking }: RequestMoreQuestionsProps) {
  const ranked = useFormFields({ tier: 'extended', ranked: true });
  const save = useSaveFollowUps(applicationId);
  const questions = questionsForRequest(nextQuestions, ranked.data ?? [], answers);
  const fromResults = nextQuestions.some((q) => q.definition);

  return (
    <MoreQuestionsPanel
      description={
        fromResults
          ? 'Answers that could change a lender’s decision on this request, most useful first. Saving checks only the lenders they affect.'
          : 'Questions some lenders check, most decisive first. Saving checks only the lenders that read them.'
      }
      questions={questions}
      saved={answers}
      taxonomy={taxonomy}
      saving={save.isPending}
      submitLabel="Save and check again"
      disabledReason={checking ? 'Wait for the current check to finish.' : null}
      onSubmit={(a) => save.mutate(a)}
    />
  );
}
