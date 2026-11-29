/**
 * Why a new question wasn't added (D-055), in words, with what the reviewer can do: use the suggested
 * wording, use the existing question it repeats, or, for a repeat only, add theirs anyway. A question
 * that is unrelated or raises a fair-lending concern can't be added as it is.
 */
import { AlertTriangle, Scale } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { FieldReview } from '@/lib/api-types';

const TITLE: Record<Exclude<FieldReview['verdict'], 'ok'>, string> = {
  irrelevant: 'This question doesn’t check the sentence',
  fair_lending: 'This question may raise a fair-lending concern',
  duplicate: 'This looks like a question we already ask',
};

type Props = {
  review: FieldReview;
  onUseSuggestion: (s: NonNullable<FieldReview['suggestion']>) => void;
  onUseExisting: (key: string) => void;
  onAddAnyway: () => void;
};

export function QuestionReview({ review, onUseSuggestion, onUseExisting, onAddAnyway }: Props) {
  if (review.verdict === 'ok') return null;
  const Icon = review.verdict === 'fair_lending' ? Scale : AlertTriangle;
  const { suggestion, duplicateOf } = review;
  return (
    <div role="alert" className="space-y-2 rounded-md bg-flag-soft px-3 py-3 text-sm">
      <p className="flex items-center gap-2 font-medium text-flag">
        <Icon className="size-4 shrink-0" aria-hidden />
        {TITLE[review.verdict]}
      </p>
      {review.reason && <p>{review.reason}</p>}
      {duplicateOf && (
        <p className="text-muted-foreground">
          Existing question: “{duplicateOf.label}”, which asks “{duplicateOf.question}”
        </p>
      )}
      {suggestion && review.verdict !== 'duplicate' && (
        <p className="text-muted-foreground">
          Suggested: “{suggestion.label}”, asking “{suggestion.question}”
        </p>
      )}
      <div className="flex flex-wrap gap-1.5 pt-1">
        {duplicateOf && (
          <>
            <Button type="button" size="sm" variant="outline" onClick={() => onUseExisting(duplicateOf.key)}>
              Use “{duplicateOf.label}”
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={onAddAnyway}>
              Add mine anyway
            </Button>
          </>
        )}
        {suggestion && review.verdict !== 'duplicate' && (
          <Button type="button" size="sm" variant="outline" onClick={() => onUseSuggestion(suggestion)}>
            Use the suggested wording
          </Button>
        )}
      </div>
    </div>
  );
}
