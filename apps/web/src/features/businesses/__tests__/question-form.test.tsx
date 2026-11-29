import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { field } from '../../../../test/catalog';
import { renderApp } from '../../../../test/render';
import { QuestionForm } from '../question-form';

const ownsHome = field('guarantor.owns_home', 'Owns a home', 'boolean', { question: 'Does the guarantor own their home?' });
const years = field('guarantor.years_at_residence', 'Years at residence', 'number', {
  question: 'How many years at the current home?',
  askWhen: { '==': [{ var: 'guarantor.owns_home' }, true] },
});
const questions = [
  { field: ownsHome, note: 'Checked by 2 lenders' },
  { field: years, note: 'Checked by 1 lender' },
];

describe('QuestionForm', () => {
  it('shows each question with why it matters, hides follow-ons until they apply, and saves only the answers given', async () => {
    const onSubmit = vi.fn();
    renderApp(<QuestionForm questions={questions} saved={{}} saving={false} submitLabel="Save answers" onSubmit={onSubmit} />);
    expect(screen.getByText('Checked by 2 lenders')).toBeInTheDocument();
    expect(screen.queryByText('How many years at the current home?')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save answers' })).toBeDisabled();

    await userEvent.click(screen.getByRole('radio', { name: 'Owns a home: Yes' }));
    expect(screen.getByText('How many years at the current home?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save answers' }));
    expect(onSubmit).toHaveBeenCalledWith({ 'guarantor.owns_home': true });
  });

  it('says why saving is unavailable', () => {
    renderApp(<QuestionForm questions={questions} saved={{}} saving={false} submitLabel="Save" disabledReason="Wait for the current check to finish." onSubmit={() => {}} />);
    expect(screen.getByText('Wait for the current check to finish.')).toBeInTheDocument();
  });
});
