/** A short form of offered questions, each with why it's asked; saves only the answers given. */
import { formProblems, isFieldAsked } from '@lender-match/core/browser';
import { useState } from 'react';
import { FieldInput } from '@/components/field-input';
import { Button } from '@/components/ui/button';
import type { Taxonomy } from '@/lib/api-types';
import { givenAnswers, type OfferedQuestion } from './more-questions';

type QuestionFormProps = {
  questions: readonly OfferedQuestion[];
  /** Answers already saved, so a question's show-condition can read them. */
  saved: Readonly<Record<string, unknown>>;
  taxonomy?: Taxonomy;
  saving: boolean;
  submitLabel: string;
  disabledReason?: string | null;
  onSubmit: (answers: Record<string, unknown>) => void;
};

export function QuestionForm({ questions, saved, taxonomy, saving, submitLabel, disabledReason, onSubmit }: QuestionFormProps) {
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const merged = { ...saved, ...values };
  const visible = questions.filter((q) => isFieldAsked(q.field, merged));
  const given = givenAnswers(values);
  const count = Object.keys(given).length;

  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const fields = visible.map((q) => q.field);
        // Any subset may be answered; the answers given must be valid (D-089).
        const problems = formProblems(fields, values, { saved });
        setErrors(problems);
        if (!Object.keys(problems).length && count) onSubmit(given);
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        {visible.map(({ field, note }) => (
          <div key={field.key} className="space-y-1">
            <FieldInput
              field={field}
              value={values[field.key]}
              taxonomy={taxonomy}
              error={errors[field.key]}
              onChange={(v) => {
                setValues((prev) => ({ ...prev, [field.key]: v }));
                setErrors(({ [field.key]: _gone, ...rest }) => rest);
              }}
            />
            <p className="text-xs font-medium text-primary">{note}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={saving || count === 0 || !!disabledReason}>
          {saving ? 'Saving…' : submitLabel}
        </Button>
        {disabledReason ? (
          <span className="text-sm text-muted-foreground">{disabledReason}</span>
        ) : (
          count === 0 && <span className="text-sm text-muted-foreground">Answer any of these, then save. You can skip the rest.</span>
        )}
      </div>
    </form>
  );
}
