/** "Answer more questions": the extra questions worth answering, best first, a few at a time. */
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { Taxonomy } from '@/lib/api-types';
import type { OfferedQuestion } from './more-questions';
import { QuestionForm } from './question-form';

const FIRST = 4;

type MoreQuestionsPanelProps = {
  description: string;
  questions: readonly OfferedQuestion[];
  saved: Readonly<Record<string, unknown>>;
  taxonomy?: Taxonomy;
  saving: boolean;
  submitLabel: string;
  disabledReason?: string | null;
  onSubmit: (answers: Record<string, unknown>) => void;
};

export function MoreQuestionsPanel({ description, questions, ...form }: MoreQuestionsPanelProps) {
  const [showAll, setShowAll] = useState(false);
  if (!questions.length) return null;
  const shown = showAll ? questions : questions.slice(0, FIRST);
  // Re-mount the form when the list changes, so saved questions drop out with their typed values.
  const formKey = shown.map((q) => q.field.key).join('|');

  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle className="text-base">Answer more questions</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <QuestionForm key={formKey} questions={shown} {...form} />
        {questions.length > FIRST && (
          <Button variant="link" className="h-auto px-0" onClick={() => setShowAll((v) => !v)}>
            {showAll ? 'Show fewer questions' : `Show ${questions.length - FIRST} more ${questions.length - FIRST === 1 ? 'question' : 'questions'}`}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
