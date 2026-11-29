/**
 * Adding a policy rule from the dialog, for a sentence from the policy or, without one, on the
 * reviewer's own say-so (D-059). A new question is checked and saved first (D-055); a refusal is
 * kept for the dialog to show instead of adding the rule.
 */
import { useState } from 'react';
import type { Clause, FieldReview } from '@/lib/api-types';
import type { QuestionCheck } from './new-rule-dialog';
import { fieldFromForm, ruleFromForm, type NewRuleForm } from './new-rule';
import { useReviewActions } from './use-review';

type Options = { versionId: string; documentId: string | null; clause: Clause | null; onDone: () => void };

export function useAddRule({ versionId, documentId, clause, onDone }: Options) {
  const [review, setReview] = useState<FieldReview | null>(null);
  const { resolveClause, addQuestion, addDraftQuestion, addRule } = useReviewActions(versionId);
  const done = () => (setReview(null), onDone());

  const saveRule = (form: NewRuleForm) =>
    clause
      ? resolveClause.mutate({ id: clause.id, body: { resolution: 'new_field', rule: ruleFromForm(form, clause) } }, { onSuccess: done })
      : addRule.mutate({ ...ruleFromForm(form, null), reviewerSource: form.reviewerSource.trim() }, { onSuccess: done });

  const submit = (form: NewRuleForm, useAnyway = false) => {
    if (form.fieldKey) return saveRule(form);
    const field = fieldFromForm(form.newField, documentId);
    const onSuccess = (res: { field: unknown; review: FieldReview }) => (res.field ? saveRule(form) : setReview(res.review));
    if (clause) addQuestion.mutate({ clauseId: clause.id, field, useAnyway }, { onSuccess });
    else addDraftQuestion.mutate({ field, reviewerSource: form.reviewerSource.trim(), useAnyway }, { onSuccess });
  };

  const check: QuestionCheck = {
    review,
    checking: addQuestion.isPending || addDraftQuestion.isPending,
    onClear: () => setReview(null),
    onAddAnyway: (form) => submit(form, true),
  };
  return { submit, check, saving: resolveClause.isPending || addRule.isPending, reset: () => setReview(null) };
}
