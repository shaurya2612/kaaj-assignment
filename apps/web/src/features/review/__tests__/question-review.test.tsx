import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { FieldReview } from '@/lib/api-types';
import { QuestionReview } from '../question-review';

const handlers = () => ({ onUseSuggestion: vi.fn(), onUseExisting: vi.fn(), onAddAnyway: vi.fn() });
const review = (r: Partial<FieldReview>): FieldReview => ({ verdict: 'ok', reason: '', duplicateOf: null, suggestion: null, ...r });

describe('QuestionReview', () => {
  it('shows nothing for a question that passed', () => {
    const { container } = render(<QuestionReview review={review({})} {...handlers()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('offers the existing question, or adding a repeat anyway', async () => {
    const h = handlers();
    render(<QuestionReview review={review({ verdict: 'duplicate', reason: 'Same.', duplicateOf: { key: 'guarantor.fico', label: 'Credit score', question: 'Score?' } })} {...h} />);
    await userEvent.click(screen.getByRole('button', { name: 'Use “Credit score”' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add mine anyway' }));
    expect(h.onUseExisting).toHaveBeenCalledWith('guarantor.fico');
    expect(h.onAddAnyway).toHaveBeenCalled();
  });

  it('allows no override for a fair-lending concern, only the suggested wording', async () => {
    const h = handlers();
    const suggestion = { label: 'Other income', question: 'Does the guarantor have another source of income?' };
    render(<QuestionReview review={review({ verdict: 'fair_lending', reason: 'Marital status.', suggestion })} {...h} />);
    expect(screen.getByRole('alert')).toHaveTextContent('may raise a fair-lending concern');
    expect(screen.queryByRole('button', { name: 'Add mine anyway' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Use the suggested wording' }));
    expect(h.onUseSuggestion).toHaveBeenCalledWith(suggestion);
  });
});
